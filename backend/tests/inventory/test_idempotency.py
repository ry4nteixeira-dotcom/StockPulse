"""O mesmo pedido enviado duas vezes (clique repetido, rede que falhou) vale uma vez."""

import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from tests.auth_helpers import rows
from tests.inventory.helpers import move, stock_of
from tests.inventory.test_concurrency import at_once, same_session
from tests.world import World, add_product


def send(client: TestClient, kind: str, product: str, key: str, **body: object) -> Any:
    payload = {"product_id": product, "reason": "Conferência", **body}
    return client.post(f"/api/v1/movements/{kind}", json=payload, headers={"Idempotency-Key": key})


def new_key() -> str:
    return str(uuid.uuid4())


def count(db: Engine, table: str, where: str) -> int:
    return int(rows(db, f"SELECT count(*) AS n FROM {table} WHERE {where}")[0]["n"])


def test_repeating_a_request_registers_one_movement(world: World, db: Engine) -> None:
    product = add_product(world.admin)
    key = new_key()

    first = send(world.admin, "in", product, key, quantity=10)
    again = send(world.admin, "in", product, key, quantity=10)

    assert (first.status_code, again.status_code) == (201, 201)
    assert again.json() == first.json()
    assert stock_of(db, product) == 10
    assert count(db, "audit_logs", "action = 'stock.in'") == 1


def test_simultaneous_copies_spend_the_stock_once(world: World, db: Engine) -> None:
    product = add_product(world.admin)
    move(world.admin, "in", product, quantity=10)
    key = new_key()
    clients = [same_session(world), same_session(world)]

    responses = at_once(*[lambda c=c: send(c, "out", product, key, quantity=7) for c in clients])

    assert [response.status_code for response in responses] == [201, 201]
    assert responses[0].json()["id"] == responses[1].json()["id"]
    assert stock_of(db, product) == 3


def test_repeating_an_adjustment_does_not_report_a_changed_stock(world: World, db: Engine) -> None:
    product = add_product(world.admin)
    key = new_key()
    body = {"counted_quantity": 4, "expected_stock": 0}
    first = send(world.admin, "adjustment", product, key, **body)

    again = send(world.admin, "adjustment", product, key, **body)

    assert again.status_code == 201
    assert again.json()["id"] == first.json()["id"]


@pytest.mark.parametrize(
    ("kind", "changes"),
    [("in", {"quantity": 11}), ("in", {"quantity": 10, "reason": "Outra"}), ("out", {})],
)
def test_a_key_cannot_be_reused_for_something_else(
    world: World, db: Engine, kind: str, changes: dict[str, object]
) -> None:
    product = add_product(world.admin)
    key = new_key()
    send(world.admin, "in", product, key, quantity=10)

    response = send(world.admin, kind, product, key, **{"quantity": 10, **changes})

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "idempotency_key_reused"
    assert stock_of(db, product) == 10


def test_a_key_cannot_move_a_second_product(world: World, db: Engine) -> None:
    first, second = add_product(world.admin), add_product(world.admin, sku="OTHER")
    key = new_key()
    send(world.admin, "in", first, key, quantity=1)

    response = send(world.admin, "in", second, key, quantity=1)

    assert response.status_code == 409
    assert stock_of(db, second) == 0


def test_keys_of_another_company_are_independent(world: World, db: Engine) -> None:
    key = new_key()
    own, theirs = add_product(world.admin), add_product(world.rival)
    send(world.admin, "in", own, key, quantity=1)

    response = send(world.rival, "in", theirs, key, quantity=2)

    assert response.status_code == 201
    assert response.json()["stock_after"] == 2


def test_a_malformed_key_is_refused(world: World, db: Engine) -> None:
    product = add_product(world.admin)

    assert send(world.admin, "in", product, "abc", quantity=1).status_code == 422
    assert stock_of(db, product) == 0
