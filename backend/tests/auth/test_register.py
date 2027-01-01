from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.modules.audit import service as audit
from tests.auth_helpers import PASSWORD, browser, register, registration, rows
from tests.conftest import MakeApp


def test_register_creates_company_admin_and_session(client: TestClient) -> None:
    response = register(client)

    assert response.status_code == 201
    body = response.json()
    assert body["company"]["name"] == "Mercearia Alfa"
    assert body["user"] | {"id": "-"} == {
        "id": "-",
        "name": "Ana Souza",
        "email": "ana@example.com",
        "role": "admin",
        "must_change_password": False,
    }
    assert client.get("/api/v1/auth/me").json() == body


def test_session_cookie_is_host_only_http_only_and_secure(client: TestClient) -> None:
    cookie = register(client).headers["set-cookie"]

    assert cookie.startswith("__Host-session=")
    for attribute in ("HttpOnly", "Secure", "SameSite=lax", "Path=/"):
        assert attribute in cookie
    assert "Domain" not in cookie


def test_password_and_token_are_never_stored_in_clear(client: TestClient, db: Engine) -> None:
    register(client)

    token = client.cookies["__Host-session"]
    (user,) = rows(db, "SELECT password_hash FROM users")
    (session,) = rows(db, "SELECT token_hash FROM sessions")
    assert user["password_hash"].startswith("$argon2id$v=19$m=19456,t=2,")
    assert session["token_hash"] != token


def test_registration_is_audited_without_secrets(client: TestClient, db: Engine) -> None:
    response = register(client)

    (log,) = rows(db, "SELECT * FROM audit_logs")
    assert log["action"] == "company.registered"
    assert str(log["actor_user_id"]) == response.json()["user"]["id"]
    assert str(log["company_id"]) == response.json()["company"]["id"]
    assert log["request_id"] == response.headers["X-Request-ID"]
    assert log["after"] == {"name": "Mercearia Alfa"}
    assert PASSWORD not in str(log)


def test_email_is_unique_ignoring_case(client: TestClient, db: Engine) -> None:
    register(client)

    response = register(client, email="ANA@Example.com", company_name="Outra")

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "email_taken"
    assert len(rows(db, "SELECT id FROM companies")) == 1


def test_simultaneous_registrations_with_same_email_create_one_company(
    auth_app: FastAPI, db: Engine
) -> None:
    with browser(auth_app) as first, browser(auth_app) as second, ThreadPoolExecutor(2) as pool:
        statuses = sorted(r.status_code for r in pool.map(register, [first, second]))

    assert statuses == [201, 409]
    assert len(rows(db, "SELECT id FROM companies")) == 1


@pytest.mark.parametrize(
    "overrides",
    [
        {"password": "short"},
        {"password": "x" * 129},
        {"email": "not-an-email"},
        {"company_name": "   "},
        {"role": "admin"},
        {"company_id": "00000000-0000-0000-0000-000000000000"},
    ],
)
def test_invalid_or_unknown_fields_are_rejected(
    client: TestClient, db: Engine, overrides: dict[str, object]
) -> None:
    response = client.post("/api/v1/auth/register", json=registration(**overrides))

    assert response.status_code == 422
    assert rows(db, "SELECT id FROM companies") == []


def test_audit_failure_undoes_the_whole_registration(
    client: TestClient, db: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    def broken(*args: object, **kwargs: object) -> None:
        raise RuntimeError("audit down")

    monkeypatch.setattr(audit, "record", broken)

    assert register(client).status_code == 500
    for table in ("companies", "users", "sessions", "audit_logs"):
        assert rows(db, f"SELECT 1 FROM {table}") == []


def test_registration_can_be_switched_off(db: Engine, make_app: MakeApp) -> None:
    with browser(make_app(registration_enabled=False)) as client:
        response = register(client)

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "registration_disabled"


def test_registration_is_limited_per_ip(db: Engine, make_app: MakeApp) -> None:
    with browser(make_app(register_attempts_per_ip=2)) as client:
        statuses = [register(client, email=f"u{i}@example.com").status_code for i in range(3)]

    assert statuses == [201, 201, 429]


def test_registration_has_a_daily_cap(db: Engine, make_app: MakeApp) -> None:
    with browser(make_app(max_companies_per_day=1)) as client:
        register(client)
        response = register(client, email="bia@example.com")

    assert response.status_code == 429
    assert response.json()["error"]["code"] == "daily_limit"
