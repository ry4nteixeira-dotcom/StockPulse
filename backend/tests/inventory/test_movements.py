from collections.abc import Iterator
from contextlib import contextmanager

import pytest
from sqlalchemy import Engine, text
from sqlalchemy.exc import IntegrityError, ProgrammingError

from tests.auth_helpers import execute, rows
from tests.inventory.helpers import assert_history_matches_stock, move, stock_of
from tests.world import World, add_product


@pytest.fixture
def product(world: World) -> str:
    return add_product(world.admin)


def test_entry_and_exit_change_the_stock_and_are_recorded(
    world: World, db: Engine, product: str
) -> None:
    entry = move(world.operator, "in", product, quantity=30, reason="  Compra semanal ")
    exit_ = move(world.operator, "out", product, quantity=24, reason="Pedido balcão")

    assert (entry.status_code, exit_.status_code) == (201, 201)
    body = exit_.json()
    assert body | {"id": "-", "created_at": "-"} == {
        "id": "-",
        "created_at": "-",
        "type": "out",
        "quantity_delta": -24,
        "stock_before": 30,
        "stock_after": 6,
        "reason": "Pedido balcão",
        "product_id": product,
        "product_name": "Parafuso sextavado M8",
        "product_sku": "PAR-M8",
        "user_name": "Bruno Lima",
    }
    assert stock_of(db, product) == 6
    assert_history_matches_stock(db, product)
    logs = rows(db, "SELECT * FROM audit_logs WHERE entity_type = 'movement' ORDER BY created_at")
    assert [log["action"] for log in logs] == ["stock.in", "stock.out"]
    assert logs[0]["after"] == {
        "product_id": product,
        "type": "in",
        "quantity_delta": 30,
        "stock_before": 0,
        "stock_after": 30,
        "reason": "Compra semanal",
    }


def test_exit_above_the_stock_records_nothing(world: World, db: Engine, product: str) -> None:
    move(world.admin, "in", product, quantity=5)

    response = move(world.admin, "out", product, quantity=6)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "insufficient_stock"
    assert "5" in response.json()["error"]["message"]
    assert stock_of(db, product) == 5
    assert len(rows(db, "SELECT id FROM stock_movements")) == 1
    assert len(rows(db, "SELECT id FROM audit_logs WHERE action LIKE 'stock.%'")) == 1


def test_adjustment_receives_the_counted_quantity(world: World, db: Engine, product: str) -> None:
    move(world.admin, "in", product, quantity=10)

    response = move(world.admin, "adjustment", product, counted_quantity=7, expected_stock=10)

    assert response.status_code == 201
    assert response.json()["quantity_delta"] == -3
    assert stock_of(db, product) == 7
    assert_history_matches_stock(db, product)
    assert rows(db, "SELECT id FROM audit_logs WHERE action = 'stock.adjusted'")


@pytest.mark.parametrize(
    ("body", "code"),
    [
        ({"counted_quantity": 7, "expected_stock": 9}, "stock_changed"),
        ({"counted_quantity": 10, "expected_stock": 10}, "no_difference"),
    ],
)
def test_adjustment_is_refused(
    world: World, db: Engine, product: str, body: dict[str, int], code: str
) -> None:
    move(world.admin, "in", product, quantity=10)

    response = move(world.admin, "adjustment", product, **body)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == code
    assert stock_of(db, product) == 10


@pytest.mark.parametrize(
    "body",
    [
        {"quantity": 0},
        {"quantity": -5},
        {"quantity": 1.5},
        {"quantity": "5"},
        {"quantity": True},
        {"quantity": 10_000_000_000},
        {"quantity": 1, "reason": "  a "},
        {"quantity": 1, "reason": "x" * 301},
        {"quantity": 1, "reason": "nulo\x00"},
        {"quantity": 1, "stock_after": 99},
        {"quantity": 1, "user_id": "0" * 32},
    ],
)
def test_invalid_input_is_refused(
    world: World, db: Engine, product: str, body: dict[str, object]
) -> None:
    assert move(world.admin, "in", product, **body).status_code == 422
    assert rows(db, "SELECT id FROM stock_movements") == []


def test_stock_has_a_ceiling(world: World, product: str) -> None:
    move(world.admin, "in", product, quantity=1_000_000_000)

    response = move(world.admin, "in", product, quantity=1)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "stock_limit"


def test_inactive_product_does_not_move(world: World, db: Engine, product: str) -> None:
    world.admin.post(f"/api/v1/products/{product}/deactivate")

    response = move(world.admin, "in", product, quantity=1)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "product_inactive"
    assert stock_of(db, product) == 0


def test_history_is_newest_first_filtered_and_paginated(world: World, product: str) -> None:
    other = add_product(world.admin, sku="LUV-G", name="Luva")
    move(world.admin, "in", product, quantity=10, reason="primeira")
    move(world.admin, "out", product, quantity=1, reason="segunda")
    move(world.admin, "in", other, quantity=3, reason="terceira")

    def reasons(query: str = "") -> list[str]:
        response = world.operator.get(f"/api/v1/movements{query}")
        assert response.status_code == 200, response.text
        return [item["reason"] for item in response.json()["items"]]

    assert reasons() == ["terceira", "segunda", "primeira"]
    assert reasons(f"?product_id={product}") == ["segunda", "primeira"]
    assert reasons("?type=in") == ["terceira", "primeira"]
    assert reasons("?page=2&page_size=2") == ["primeira"]
    assert world.operator.get("/api/v1/movements?type=sale").status_code == 422


def test_product_of_another_company_cannot_be_moved_or_listed(world: World, db: Engine) -> None:
    rival = add_product(world.rival)
    move(world.rival, "in", rival, quantity=10)

    responses = [
        move(world.admin, "in", rival, quantity=1),
        move(world.admin, "out", rival, quantity=1),
        move(world.admin, "adjustment", rival, counted_quantity=0, expected_stock=10),
    ]

    assert [response.status_code for response in responses] == [404, 404, 404]
    assert stock_of(db, rival) == 10
    assert len(rows(db, "SELECT id FROM stock_movements")) == 1
    assert world.admin.get("/api/v1/movements").json()["total"] == 0
    assert world.admin.get(f"/api/v1/movements?product_id={rival}").json()["total"] == 0


def test_database_refuses_inconsistent_or_cross_company_movements(
    world: World, db: Engine, product: str
) -> None:
    move(world.admin, "in", product, quantity=5)
    rival = add_product(world.rival)

    for change in ("stock_after = 99", "quantity_delta = -5", f"product_id = '{rival}'"):
        with pytest.raises(IntegrityError), db.begin() as conn:
            conn.execute(text(f"UPDATE stock_movements SET {change}"))


@pytest.mark.parametrize(
    "statement", ["UPDATE stock_movements SET reason = 'x'", "DELETE FROM stock_movements"]
)
def test_api_role_cannot_rewrite_history(
    world: World, app_engine: Engine, product: str, statement: str
) -> None:
    move(world.admin, "in", product, quantity=5)

    with pytest.raises(ProgrammingError, match="permission denied"), app_engine.begin() as conn:
        conn.execute(text(statement))


@contextmanager
def failing_on(db: Engine, table: str, event: str) -> Iterator[None]:
    """Faz o banco falhar de verdade ao gravar em `table`, no meio da operação."""
    execute(
        db,
        "CREATE OR REPLACE FUNCTION test_fail() RETURNS trigger LANGUAGE plpgsql"
        " AS $$ BEGIN RAISE EXCEPTION 'forced failure'; END $$",
    )
    execute(
        db,
        f"CREATE TRIGGER test_fail AFTER {event} ON {table}"
        " FOR EACH ROW EXECUTE FUNCTION test_fail()",
    )
    try:
        yield
    finally:
        execute(db, f"DROP TRIGGER test_fail ON {table}")
        execute(db, "DROP FUNCTION test_fail()")


@pytest.mark.parametrize(
    ("table", "event"),
    [("products", "UPDATE"), ("stock_movements", "INSERT"), ("audit_logs", "INSERT")],
)
def test_a_failure_in_any_step_records_nothing(
    world: World, db: Engine, product: str, table: str, event: str
) -> None:
    move(world.admin, "in", product, quantity=10)
    audit_count = len(rows(db, "SELECT id FROM audit_logs"))

    with failing_on(db, table, event):
        response = move(world.admin, "out", product, quantity=4)

    assert response.status_code == 500
    assert "forced" not in response.text
    assert stock_of(db, product) == 10
    assert len(rows(db, "SELECT id FROM stock_movements")) == 1
    assert len(rows(db, "SELECT id FROM audit_logs")) == audit_count
