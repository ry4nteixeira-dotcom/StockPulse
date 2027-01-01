"""Quem recebeu a senha de outra pessoa só faz uma coisa até trocá-la."""

import re
import uuid

import pytest
from sqlalchemy import Engine

from tests.auth_helpers import PASSWORD, rows
from tests.security.test_permissions import PRIVATE
from tests.world import World, add_user, signed_in

NEWCOMER = "carla@example.com"
OWN_PASSWORD = "my-very-own-password"
# O que continua liberado: saber quem sou, sair e trocar a senha.
ALLOWED = {"/api/v1/auth/me", "/api/v1/auth/logout", "/api/v1/auth/change-password"}


def flag(db: Engine, email: str) -> bool:
    (row,) = rows(db, f"SELECT must_change_password FROM users WHERE email = '{email}'")
    return bool(row["must_change_password"])


@pytest.mark.parametrize(
    "route", [route for route, _ in PRIVATE if route[1] not in ALLOWED], ids=" ".join
)
def test_initial_password_opens_no_other_route(world: World, route: tuple[str, str]) -> None:
    add_user(world.admin, NEWCOMER, role="admin", keep_initial_password=True)
    newcomer = signed_in(world.app, NEWCOMER)
    method, template = route
    path = re.sub(r"\{\w+\}", str(uuid.uuid4()), template)

    response = newcomer.request(method, path, json={} if method in ("post", "patch") else None)

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "password_change_required"


def test_changing_the_password_unlocks_the_account(world: World, db: Engine) -> None:
    add_user(world.admin, NEWCOMER, keep_initial_password=True)
    newcomer = signed_in(world.app, NEWCOMER)
    assert newcomer.get("/api/v1/auth/me").json()["user"]["must_change_password"] is True

    changed = newcomer.post(
        "/api/v1/auth/change-password",
        json={"current_password": PASSWORD, "new_password": OWN_PASSWORD},
    )

    assert changed.status_code == 204
    assert newcomer.get("/api/v1/auth/me").json()["user"]["must_change_password"] is False
    assert newcomer.get("/api/v1/products").status_code == 200
    assert flag(db, NEWCOMER) is False


def test_the_initial_password_cannot_be_kept(world: World, db: Engine) -> None:
    add_user(world.admin, NEWCOMER, keep_initial_password=True)
    newcomer = signed_in(world.app, NEWCOMER)

    response = newcomer.post(
        "/api/v1/auth/change-password",
        json={"current_password": PASSWORD, "new_password": PASSWORD},
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "same_password"
    assert flag(db, NEWCOMER) is True


def test_a_reset_by_the_admin_requires_a_new_change(world: World, db: Engine) -> None:
    user_id = add_user(world.admin, NEWCOMER)
    assert flag(db, NEWCOMER) is False

    world.admin.post(f"/api/v1/users/{user_id}/reset-password", json={"password": OWN_PASSWORD})

    assert flag(db, NEWCOMER) is True


def test_whoever_registers_the_company_chose_the_password(world: World, db: Engine) -> None:
    assert flag(db, "ana@example.com") is False
