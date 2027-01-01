from sqlalchemy import Engine

from tests.inventory.helpers import move
from tests.reports.helpers import at, days_ago, move_in_time
from tests.world import World, add_product


def test_empty_company(world: World) -> None:
    body = world.operator.get("/api/v1/dashboard").json()

    assert body["products"] == 0
    assert (body["low_stock"], body["out_of_stock"]) == (0, 0)
    assert body["recent_movements"] == []
    assert len(body["daily"]) == 30
    assert body["daily"][-1] == {"date": str(days_ago(0)), "entries": 0, "exits": 0}
    assert body["daily"][0]["date"] == str(days_ago(29))


def test_numbers_match_the_known_movements(world: World, db: Engine) -> None:
    low = add_product(world.admin, sku="A", name="Arruela", min_stock=20)
    add_product(world.admin, sku="B", name="Bucha", min_stock=5)
    fine = add_product(world.admin, sku="C", name="Cola")
    gone = add_product(world.admin, sku="D", name="Disco")
    world.admin.post(f"/api/v1/products/{gone}/deactivate")
    move(world.admin, "in", low, quantity=10, reason="antiga")
    move(world.admin, "out", low, quantity=4, reason="ontem tarde")
    move(world.admin, "in", fine, quantity=7, reason="hoje")
    move(world.admin, "adjustment", fine, counted_quantity=5, expected_stock=7)
    move_in_time(db, "antiga", at(days_ago(45)))
    # 23h30 em São Paulo já é o dia seguinte em UTC.
    move_in_time(db, "ontem tarde", at(days_ago(1), 23, 30))

    body = world.operator.get("/api/v1/dashboard").json()

    assert body["products"] == 3
    assert body["low_stock"] == 2  # Arruela (6 de 20) e Bucha (0 de 5)
    assert body["out_of_stock"] == 1  # Bucha
    daily = {day["date"]: (day["entries"], day["exits"]) for day in body["daily"]}
    assert daily[str(days_ago(0))] == (7, 0)  # o ajuste não conta como entrada nem saída
    assert daily[str(days_ago(1))] == (0, 4)
    assert sum(entries for entries, _ in daily.values()) == 7
    assert [item["reason"] for item in body["recent_movements"]][:2] == ["Conferência", "hoje"]


def test_only_own_company_counts(world: World) -> None:
    rival = add_product(world.rival, min_stock=3)
    move(world.rival, "in", rival, quantity=1)

    body = world.admin.get("/api/v1/dashboard").json()

    assert (body["products"], body["low_stock"], body["recent_movements"]) == (0, 0, [])
    assert sum(day["entries"] for day in body["daily"]) == 0


def test_stock_value_uses_cost_price_and_only_the_own_company(world: World) -> None:
    empty = world.admin.get("/api/v1/dashboard").json()["stock_value"]
    screws = add_product(world.admin, cost_price="0.35")
    tape = add_product(world.admin, sku="FIT", cost_price="4.90")
    move(world.admin, "in", screws, quantity=100)
    move(world.admin, "in", tape, quantity=3)
    rival = add_product(world.rival, cost_price="999.00")
    move(world.rival, "in", rival, quantity=5)

    value = world.operator.get("/api/v1/dashboard").json()["stock_value"]

    assert (empty, value) == ("0.00", "49.70")
