"""Toda rota precisa estar aqui. Rota nova sem regra de acesso faz o teste falhar."""

import re
import uuid

import pytest
from fastapi import FastAPI

from tests.world import World

PUBLIC, SIGNED_IN, ADMIN = "public", "signed_in", "admin"

MATRIX = {
    ("get", "/api/v1/health"): PUBLIC,
    ("get", "/api/v1/public-config"): PUBLIC,
    ("post", "/api/v1/auth/register"): PUBLIC,
    ("post", "/api/v1/auth/login"): PUBLIC,
    ("get", "/api/v1/auth/me"): SIGNED_IN,
    ("post", "/api/v1/auth/logout"): SIGNED_IN,
    ("post", "/api/v1/auth/change-password"): SIGNED_IN,
    ("get", "/api/v1/users"): ADMIN,
    ("post", "/api/v1/users"): ADMIN,
    ("patch", "/api/v1/users/{user_id}"): ADMIN,
    ("post", "/api/v1/users/{user_id}/reset-password"): ADMIN,
    ("get", "/api/v1/categories"): SIGNED_IN,
    ("post", "/api/v1/categories"): ADMIN,
    ("patch", "/api/v1/categories/{category_id}"): ADMIN,
    ("delete", "/api/v1/categories/{category_id}"): ADMIN,
    ("get", "/api/v1/products"): SIGNED_IN,
    ("post", "/api/v1/products"): ADMIN,
    ("get", "/api/v1/products/{product_id}"): SIGNED_IN,
    ("patch", "/api/v1/products/{product_id}"): ADMIN,
    ("post", "/api/v1/products/{product_id}/deactivate"): ADMIN,
    ("post", "/api/v1/products/{product_id}/activate"): ADMIN,
    ("get", "/api/v1/movements"): SIGNED_IN,
    ("post", "/api/v1/movements/in"): SIGNED_IN,
    ("post", "/api/v1/movements/out"): SIGNED_IN,
    ("post", "/api/v1/movements/adjustment"): ADMIN,
    ("get", "/api/v1/dashboard"): SIGNED_IN,
    ("get", "/api/v1/reports/low-stock"): SIGNED_IN,
    ("get", "/api/v1/reports/movement-summary"): SIGNED_IN,
    ("get", "/api/v1/audit-logs"): ADMIN,
}
PRIVATE = [(route, level) for route, level in MATRIX.items() if level != PUBLIC]


def test_every_route_is_in_the_matrix(api_app: FastAPI) -> None:
    routes = {
        (method, path)
        for path, operations in api_app.openapi()["paths"].items()
        for method in operations
    }

    assert routes == set(MATRIX)


@pytest.mark.parametrize(("route", "level"), PRIVATE)
def test_access(world: World, route: tuple[str, str], level: str) -> None:
    method, template = route
    path = re.sub(r"\{\w+\}", str(uuid.uuid4()), template)
    body: dict[str, object] | None = {} if method in ("post", "patch") else None

    anonymous = world.anonymous.request(method, path, json=body).status_code
    operator = world.operator.request(method, path, json=body).status_code
    admin = world.admin.request(method, path, json=body).status_code

    assert anonymous == 401
    assert (operator == 403) is (level == ADMIN), operator
    assert operator != 401
    assert admin not in (401, 403)
