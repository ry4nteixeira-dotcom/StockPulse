import pytest
from sqlalchemy import Engine

from tests.inventory.helpers import move
from tests.reports.helpers import at, days_ago, move_in_time
from tests.world import World, add_product

SUMMARY = "/api/v1/reports/movement-summary"


def test_low_stock_lists_what_is_missing_most_urgent_first(world: World) -> None:
    some = add_product(world.admin, sku="A", name="Arruela", min_stock=10)
    add_product(world.admin, sku="B", name="Bucha", min_stock=2)
    enough = add_product(world.admin, sku="C", name="Cola", min_stock=1)
    add_product(world.admin, sku="D", name="Disco")
    move(world.admin, "in", some, quantity=4)
    move(world.admin, "in", enough, quantity=1)
    rival = add_product(world.rival, min_stock=9)
    assert rival

    body = world.operator.get("/api/v1/reports/low-stock").json()

    assert [item["sku"] for item in body["items"]] == ["B", "A"]
    assert body["total"] == 2


@pytest.fixture
def history(world: World, db: Engine) -> dict[str, str]:
    first = add_product(world.admin, sku="A", name="Arruela")
    second = add_product(world.admin, sku="B", name="Bucha")
    move(world.admin, "in", first, quantity=20, reason="mov1")
    move(world.admin, "out", first, quantity=5, reason="mov2")
    move(world.admin, "adjustment", first, counted_quantity=12, expected_stock=15, reason="mov3")
    move(world.admin, "in", second, quantity=8, reason="mov4")
    assert world.admin.get("/api/v1/movements").json()["total"] == 4
    move_in_time(db, "mov1", at(days_ago(10), 0, 0))
    move_in_time(db, "mov2", at(days_ago(5), 23, 59))
    move_in_time(db, "mov3", at(days_ago(4), 0, 0))
    rival = add_product(world.rival)
    move(world.rival, "in", rival, quantity=100)
    return {"first": first, "second": second, "rival": rival}


def test_summary_per_product_with_totals(world: World, history: dict[str, str]) -> None:
    body = world.operator.get(SUMMARY).json()

    rows = [(i["sku"], i["entries"], i["exits"], i["adjustments"]) for i in body["items"]]
    assert rows == [("A", 20, 5, -3), ("B", 8, 0, 0)]
    assert body["totals"] == {"entries": 28, "exits": 5, "adjustments": -3}
    assert (body["total"], body["items"][0]["movements"]) == (2, 3)


def test_summary_period_includes_both_ends_in_local_time(
    world: World, history: dict[str, str]
) -> None:
    query = f"?date_from={days_ago(10)}&date_to={days_ago(5)}"

    body = world.operator.get(SUMMARY + query).json()

    assert body["totals"] == {"entries": 20, "exits": 5, "adjustments": 0}
    assert [i["sku"] for i in body["items"]] == ["A"]


def test_summary_of_one_product(world: World, history: dict[str, str]) -> None:
    body = world.operator.get(f"{SUMMARY}?product_id={history['second']}").json()

    assert body["totals"] == {"entries": 8, "exits": 0, "adjustments": 0}


def test_summary_never_includes_another_company(world: World, history: dict[str, str]) -> None:
    body = world.admin.get(f"{SUMMARY}?product_id={history['rival']}").json()

    assert (body["items"], body["totals"]) == ([], {"entries": 0, "exits": 0, "adjustments": 0})


def test_history_filters_by_period(world: World, history: dict[str, str]) -> None:
    query = f"?date_from={days_ago(5)}&date_to={days_ago(4)}"

    body = world.operator.get(f"/api/v1/movements{query}").json()

    assert [item["reason"] for item in body["items"]] == ["mov3", "mov2"]


@pytest.mark.parametrize("path", ["/api/v1/movements", SUMMARY, "/api/v1/audit-logs"])
@pytest.mark.parametrize(
    "query",
    [
        "?date_from=2027-02-01&date_to=2027-01-01",
        "?date_from=0001-01-01",
        "?date_to=9999-12-31",
        "?date_from=ontem",
    ],
)
def test_invalid_period_is_refused(world: World, path: str, query: str) -> None:
    assert world.admin.get(path + query).status_code == 422
