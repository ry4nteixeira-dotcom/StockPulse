"""Toda rota com ID recebe o ID de outra empresa: a resposta é 404 e nada muda."""

from collections.abc import Callable

import pytest
from fastapi import FastAPI
from sqlalchemy import Engine

from tests.auth_helpers import rows
from tests.world import World, add_user

# Cria o recurso na empresa rival e devolve o caminho com o ID dele e um corpo válido.
Case = Callable[[World], tuple[str, dict[str, object] | None]]


def rival_user(world: World) -> str:
    return add_user(world.rival, "otto@example.com", name="Otto Reis")


CASES: dict[tuple[str, str], Case] = {
    ("patch", "/api/v1/users/{user_id}"): lambda w: (
        f"/api/v1/users/{rival_user(w)}",
        {"is_active": False},
    ),
    ("post", "/api/v1/users/{user_id}/reset-password"): lambda w: (
        f"/api/v1/users/{rival_user(w)}/reset-password",
        {"password": "another-long-password"},
    ),
}


def test_every_route_with_an_id_has_a_case(api_app: FastAPI) -> None:
    routes = {
        (method, path)
        for path, operations in api_app.openapi()["paths"].items()
        for method in operations
        if "{" in path
    }

    assert routes == set(CASES)


def snapshot(db: Engine) -> dict[str, object]:
    return {"users": rows(db, "SELECT * FROM users ORDER BY id")}


@pytest.mark.parametrize("route", list(CASES))
def test_other_company_id_is_not_found(world: World, db: Engine, route: tuple[str, str]) -> None:
    path, body = CASES[route](world)
    before = snapshot(db)

    response = world.admin.request(route[0], path, json=body)

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"
    assert snapshot(db) == before
