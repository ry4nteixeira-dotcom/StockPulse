from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from tests.auth_helpers import PASSWORD, browser, execute, login, rows
from tests.world import OPERATOR_EMAIL, World, add_user, signed_in

NEW_PASSWORD = "another-long-password"


def users_by_email(client: TestClient) -> dict[str, dict[str, object]]:
    response = client.get("/api/v1/users")
    assert response.status_code == 200, response.text
    return {user["email"]: user for user in response.json()["items"]}


def user_id(world: World, email: str = OPERATOR_EMAIL) -> str:
    return str(users_by_email(world.admin)[email]["id"])


def audit_of(db: Engine, action: str) -> list[dict[str, object]]:
    return rows(db, f"SELECT * FROM audit_logs WHERE action = '{action}' ORDER BY created_at")


def test_list_shows_only_the_own_company_paginated(world: World) -> None:
    body = world.admin.get("/api/v1/users").json()

    assert [user["email"] for user in body["items"]] == ["ana@example.com", OPERATOR_EMAIL]
    assert (body["total"], body["page"], body["page_size"]) == (2, 1, 20)
    second = world.admin.get("/api/v1/users?page=2&page_size=1").json()
    assert [user["email"] for user in second["items"]] == [OPERATOR_EMAIL]
    assert "password_hash" not in str(body) and "$argon2" not in str(body)
    assert PASSWORD not in str(body)
    assert world.admin.get("/api/v1/users?page_size=101").status_code == 422


def test_created_user_can_sign_in_and_is_audited(world: World, db: Engine) -> None:
    add_user(world.admin, "carla@example.com", name="Carla Dias")

    me = signed_in(world.app, "carla@example.com").get("/api/v1/auth/me").json()
    assert me["user"]["role"] == "operator"
    assert me["company"]["name"] == "Mercearia Alfa"
    log = audit_of(db, "user.created")[-1]
    assert log["after"] == {
        "name": "Carla Dias",
        "email": "carla@example.com",
        "role": "operator",
        "is_active": True,
    }
    assert PASSWORD not in str(log)


def test_email_is_unique_across_companies(world: World, db: Engine) -> None:
    response = world.rival.post(
        "/api/v1/users",
        json={
            "name": "Outro",
            "email": "BRUNO@example.com",
            "password": PASSWORD,
            "role": "operator",
        },
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "email_taken"
    assert len(rows(db, "SELECT id FROM users")) == 3


@pytest.mark.parametrize(
    "extra",
    [{"company_id": "0" * 32}, {"is_active": False}, {"role": "owner"}, {"name": "Bad\x00name"}],
)
def test_create_rejects_unexpected_input(world: World, extra: dict[str, object]) -> None:
    payload = {
        "name": "Carla Dias",
        "email": "carla@example.com",
        "password": PASSWORD,
        "role": "operator",
    } | extra

    assert world.admin.post("/api/v1/users", json=payload).status_code == 422


@pytest.mark.parametrize("patch", [{"name": None}, {"role": None}, {"email": "x@example.com"}])
def test_update_rejects_unexpected_input(world: World, patch: dict[str, object]) -> None:
    response = world.admin.patch(f"/api/v1/users/{user_id(world)}", json=patch)

    assert response.status_code == 422


def test_role_change_applies_on_the_next_request(world: World, db: Engine) -> None:
    target = user_id(world)

    response = world.admin.patch(f"/api/v1/users/{target}", json={"role": "admin"})

    assert response.status_code == 200
    assert world.operator.get("/api/v1/users").status_code == 200
    log = audit_of(db, "user.role_changed")[-1]
    assert (log["before"], log["after"]) == ({"role": "operator"}, {"role": "admin"})


def test_renaming_a_user_is_audited(world: World, db: Engine) -> None:
    user_id = add_user(world.admin, "carla@example.com", name="Carla Dias")

    world.admin.patch(f"/api/v1/users/{user_id}", json={"name": "Carla Souza"})

    log = audit_of(db, "user.updated")[-1]
    assert (log["before"], log["after"]) == ({"name": "Carla Dias"}, {"name": "Carla Souza"})


def test_unchanged_values_are_not_audited(world: World, db: Engine) -> None:
    world.admin.patch(f"/api/v1/users/{user_id(world)}", json={"role": "operator"})

    assert audit_of(db, "user.role_changed") == []


def test_deactivation_ends_sessions_and_blocks_login(world: World, db: Engine) -> None:
    target = user_id(world)

    world.admin.patch(f"/api/v1/users/{target}", json={"is_active": False})

    assert world.operator.get("/api/v1/auth/me").status_code == 401
    assert login(browser(world.app), OPERATOR_EMAIL).status_code == 401
    assert len(audit_of(db, "user.deactivated")) == 1

    world.admin.patch(f"/api/v1/users/{target}", json={"is_active": True})

    # A sessão antiga não volta a valer.
    assert world.operator.get("/api/v1/auth/me").status_code == 401
    assert login(browser(world.app), OPERATOR_EMAIL).status_code == 200
    assert len(audit_of(db, "user.activated")) == 1


@pytest.mark.parametrize("patch", [{"role": "operator"}, {"is_active": False}])
def test_last_admin_cannot_be_removed(world: World, db: Engine, patch: dict[str, object]) -> None:
    response = world.admin.patch(f"/api/v1/users/{user_id(world, 'ana@example.com')}", json=patch)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "last_admin"
    assert world.admin.get("/api/v1/users").status_code == 200


def test_inactive_admin_does_not_count_as_an_admin(world: World) -> None:
    second = add_user(world.admin, "carla@example.com", role="admin")
    world.admin.patch(f"/api/v1/users/{second}", json={"is_active": False})

    response = world.admin.patch(
        f"/api/v1/users/{user_id(world, 'ana@example.com')}", json={"role": "operator"}
    )

    assert response.status_code == 409


def test_two_admins_demoting_each_other_leave_one_admin(world: World, db: Engine) -> None:
    second = add_user(world.admin, "carla@example.com", role="admin")
    first = user_id(world, "ana@example.com")
    carla = signed_in(world.app, "carla@example.com")
    barrier = Barrier(2)

    def demote(client: TestClient, target: str) -> int:
        barrier.wait()
        return client.patch(f"/api/v1/users/{target}", json={"role": "operator"}).status_code

    with ThreadPoolExecutor(2) as pool:
        results = [
            pool.submit(demote, world.admin, second),
            pool.submit(demote, carla, first),
        ]
        statuses = sorted(result.result() for result in results)

    # Quem perdeu a corrida já não é administrador (403) ou seria o último (409).
    assert statuses[0] == 200 and statuses[1] in (403, 409)
    admins = rows(
        db,
        "SELECT email FROM users WHERE role = 'admin' AND is_active"
        " AND email <> 'rita@example.com'",
    )
    assert len(admins) == 1


def test_password_reset_ends_sessions(world: World, db: Engine) -> None:
    response = world.admin.post(
        f"/api/v1/users/{user_id(world)}/reset-password", json={"password": NEW_PASSWORD}
    )

    assert response.status_code == 204
    assert world.operator.get("/api/v1/auth/me").status_code == 401
    assert login(browser(world.app), OPERATOR_EMAIL).status_code == 401
    assert login(browser(world.app), OPERATOR_EMAIL, NEW_PASSWORD).status_code == 200
    (log,) = audit_of(db, "user.password_reset")
    assert NEW_PASSWORD not in str(log)


def test_own_password_cannot_be_reset_without_the_current_one(world: World) -> None:
    response = world.admin.post(
        f"/api/v1/users/{user_id(world, 'ana@example.com')}/reset-password",
        json={"password": NEW_PASSWORD},
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "use_change_password"


def change_password(client: TestClient, current: str = PASSWORD, new: str = NEW_PASSWORD) -> int:
    return client.post(
        "/api/v1/auth/change-password",
        json={"current_password": current, "new_password": new},
    ).status_code


def test_changing_the_password_rotates_and_ends_other_sessions(world: World, db: Engine) -> None:
    other_device = signed_in(world.app, OPERATOR_EMAIL)
    old_token = world.operator.cookies["__Host-session"]

    assert change_password(world.operator) == 204

    assert world.operator.cookies["__Host-session"] != old_token
    assert world.operator.get("/api/v1/auth/me").status_code == 200
    assert other_device.get("/api/v1/auth/me").status_code == 401
    assert login(browser(world.app), OPERATOR_EMAIL, NEW_PASSWORD).status_code == 200
    (log,) = audit_of(db, "auth.password_changed")
    assert PASSWORD not in str(log) and NEW_PASSWORD not in str(log)


def test_wrong_current_password_changes_nothing(world: World, db: Engine) -> None:
    response = world.operator.post(
        "/api/v1/auth/change-password",
        json={"current_password": "not-the-password", "new_password": NEW_PASSWORD},
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "wrong_password"
    assert login(browser(world.app), OPERATOR_EMAIL).status_code == 200


def test_guessing_the_current_password_is_limited(world: World) -> None:
    statuses = [change_password(world.operator, current="wrong-guess-1") for _ in range(6)]

    assert statuses == [422, 422, 422, 422, 422, 429]


def test_demo_company_accounts_cannot_be_changed(world: World, db: Engine) -> None:
    target = user_id(world)
    execute(db, "UPDATE companies SET is_demo = true")
    new_user = {
        "name": "Carla Dias",
        "email": "carla@example.com",
        "password": PASSWORD,
        "role": "operator",
    }

    responses = [
        world.admin.post("/api/v1/users", json=new_user),
        world.admin.patch(f"/api/v1/users/{target}", json={"is_active": False}),
        world.admin.post(f"/api/v1/users/{target}/reset-password", json={"password": NEW_PASSWORD}),
        world.admin.post(
            "/api/v1/auth/change-password",
            json={"current_password": PASSWORD, "new_password": NEW_PASSWORD},
        ),
    ]

    assert [response.status_code for response in responses] == [403, 403, 403, 403]
    assert {response.json()["error"]["code"] for response in responses} == {"demo_restricted"}
