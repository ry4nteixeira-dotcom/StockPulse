from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import Engine

from tests.auth_helpers import browser, rows
from tests.inventory.helpers import assert_history_matches_stock, move, stock_of
from tests.world import World, add_product


def same_session(world: World) -> TestClient:
    client = browser(world.app)
    client.cookies.update(world.admin.cookies)
    return client


def at_once(*requests: Callable[[], Any]) -> list[Any]:
    barrier = Barrier(len(requests))

    def run(request: Callable[[], Any]) -> Any:
        barrier.wait()
        return request()

    with ThreadPoolExecutor(len(requests)) as pool:
        return list(pool.map(run, requests))


def test_two_exits_cannot_spend_the_same_stock(world: World, db: Engine) -> None:
    product = add_product(world.admin)
    move(world.admin, "in", product, quantity=10)
    clients = [same_session(world), same_session(world)]

    responses = at_once(*[lambda c=c: move(c, "out", product, quantity=7) for c in clients])

    assert sorted(response.status_code for response in responses) == [201, 409]
    assert stock_of(db, product) == 3
    assert_history_matches_stock(db, product)


def test_many_exits_stop_exactly_at_zero(world: World, db: Engine) -> None:
    product = add_product(world.admin)
    move(world.admin, "in", product, quantity=5)
    clients = [same_session(world) for _ in range(10)]

    responses = at_once(*[lambda c=c: move(c, "out", product, quantity=1) for c in clients])

    assert sorted(response.status_code for response in responses) == [201] * 5 + [409] * 5
    assert stock_of(db, product) == 0
    assert_history_matches_stock(db, product)


def test_adjustment_racing_an_exit_keeps_the_history_consistent(world: World, db: Engine) -> None:
    product = add_product(world.admin)
    move(world.admin, "in", product, quantity=10)
    first, second = same_session(world), same_session(world)

    adjustment, exit_ = at_once(
        lambda: move(first, "adjustment", product, counted_quantity=8, expected_stock=10),
        lambda: move(second, "out", product, quantity=3),
    )

    assert exit_.status_code == 201
    # Ou o ajuste chegou antes (8 - 3), ou o saldo já tinha mudado (10 - 3).
    assert (adjustment.status_code, stock_of(db, product)) in [(201, 5), (409, 7)]
    assert_history_matches_stock(db, product)


def test_deactivation_racing_an_entry_never_hides_stock(world: World, db: Engine) -> None:
    product = add_product(world.admin)
    first, second = same_session(world), same_session(world)

    at_once(
        lambda: first.post(f"/api/v1/products/{product}/deactivate"),
        lambda: move(second, "in", product, quantity=1),
    )

    (row,) = rows(db, "SELECT is_active, current_stock FROM products")
    assert (row["is_active"], row["current_stock"]) in [(True, 1), (False, 0)]
