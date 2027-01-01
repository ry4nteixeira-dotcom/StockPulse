from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import Engine

from tests.auth_helpers import rows


def move(client: TestClient, kind: str, product: str, **body: object) -> Any:
    payload = {"product_id": product, "reason": "Conferência", **body}
    return client.post(f"/api/v1/movements/{kind}", json=payload)


def stock_of(db: Engine, product: str) -> int:
    (row,) = rows(db, f"SELECT current_stock FROM products WHERE id = '{product}'")
    return int(row["current_stock"])


def assert_history_matches_stock(db: Engine, product: str) -> None:
    """Cada movimentação parte do saldo deixado pela anterior, e a soma dá o saldo atual."""
    history = rows(
        db,
        "SELECT stock_before, stock_after, quantity_delta FROM stock_movements"
        f" WHERE product_id = '{product}' ORDER BY created_at, id",
    )
    balance = 0
    for movement in history:
        assert movement["stock_before"] == balance
        balance += movement["quantity_delta"]
        assert movement["stock_after"] == balance
    assert stock_of(db, product) == balance
