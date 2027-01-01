import logging

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.main import create_app
from tests.auth_helpers import PASSWORD, browser, execute, login, register, rows
from tests.conftest import make_settings


@pytest.fixture
def registered(client: TestClient) -> TestClient:
    register(client)
    client.cookies.clear()
    return client


def test_login_with_valid_credentials_starts_a_session(registered: TestClient) -> None:
    response = login(registered, email="  ANA@example.com ")

    assert response.status_code == 200
    assert registered.get("/api/v1/auth/me").status_code == 200


def test_wrong_password_and_unknown_email_look_the_same(registered: TestClient) -> None:
    wrong = login(registered, password="wrong-password-123")
    unknown = login(registered, email="nobody@example.com")

    for response in (wrong, unknown):
        assert response.status_code == 401
        assert "set-cookie" not in response.headers
    assert wrong.json()["error"]["message"] == unknown.json()["error"]["message"]
    assert wrong.json()["error"]["code"] == "invalid_credentials"


def test_failed_login_of_known_user_is_audited(registered: TestClient, db: Engine) -> None:
    login(registered, password="wrong-password-123")

    logs = rows(db, "SELECT * FROM audit_logs WHERE action = 'auth.login_failed'")
    assert len(logs) == 1
    assert "wrong-password-123" not in str(logs)


def test_unknown_email_is_logged_without_the_address(
    registered: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.INFO, logger="stockpulse"):
        login(registered, email="secret-person@example.com")

    assert "login failed for unknown account" in caplog.text
    assert "secret-person" not in caplog.text


def test_inactive_user_cannot_log_in_or_keep_a_session(client: TestClient, db: Engine) -> None:
    register(client)
    execute(db, "UPDATE users SET is_active = false")

    assert client.get("/api/v1/auth/me").status_code == 401
    assert login(client).status_code == 401


def test_repeated_failures_are_throttled_per_ip_and_email(registered: TestClient) -> None:
    for _ in range(5):
        assert login(registered, password="wrong-password-123").status_code == 401

    blocked = login(registered, password=PASSWORD)

    assert blocked.status_code == 429
    assert blocked.json()["error"]["code"] == "too_many_attempts"
    assert login(registered, email="other@example.com").status_code == 401


def test_successful_login_clears_the_failure_count(registered: TestClient) -> None:
    for _ in range(3):
        for _ in range(4):
            login(registered, password="wrong-password-123")
        assert login(registered).status_code == 200


def test_attempts_are_also_limited_per_ip(db: Engine) -> None:
    with browser(create_app(make_settings(login_attempts_per_ip=3))) as client:
        statuses = [login(client, email=f"u{i}@example.com").status_code for i in range(4)]

    assert statuses == [401, 401, 401, 429]


def test_anonymous_and_forged_cookies_are_rejected(client: TestClient) -> None:
    assert client.get("/api/v1/auth/me").status_code == 401
    client.cookies.set("__Host-session", "forged")
    response = client.get("/api/v1/auth/me")

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "not_authenticated"


@pytest.mark.parametrize(
    "change",
    [
        "last_seen_at = now() - interval '25 hours'",
        "expires_at = now() - interval '1 second'",
    ],
)
def test_idle_and_expired_sessions_are_rejected(
    client: TestClient, db: Engine, change: str
) -> None:
    register(client)
    execute(db, f"UPDATE sessions SET {change}")

    assert client.get("/api/v1/auth/me").status_code == 401


def test_role_is_read_from_the_database_on_every_request(client: TestClient, db: Engine) -> None:
    register(client)
    execute(db, "UPDATE users SET role = 'operator'")

    assert client.get("/api/v1/auth/me").json()["user"]["role"] == "operator"


def test_logout_revokes_the_session_on_the_server(client: TestClient, db: Engine) -> None:
    register(client)
    token = client.cookies["__Host-session"]

    assert client.post("/api/v1/auth/logout").status_code == 204

    client.cookies.set("__Host-session", token)
    assert client.get("/api/v1/auth/me").status_code == 401
    assert rows(db, "SELECT 1 FROM audit_logs WHERE action = 'auth.logout'")


@pytest.mark.parametrize("headers", [{}, {"Origin": "https://evil.example"}])
def test_writes_require_a_trusted_origin(
    auth_app: FastAPI, db: Engine, headers: dict[str, str]
) -> None:
    with TestClient(auth_app, base_url="https://testserver", headers=headers) as client:
        response = register(client)

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "origin_not_allowed"
    assert rows(db, "SELECT 1 FROM companies") == []


def test_development_cookie_works_over_plain_http(db: Engine) -> None:
    settings = make_settings(environment="development", trusted_origins=["http://testserver"])
    app = create_app(settings)
    with TestClient(app, headers={"Origin": "http://testserver"}) as client:
        cookie = register(client).headers["set-cookie"]
        assert cookie.startswith("session=")
        assert "Secure" not in cookie
        assert client.get("/api/v1/auth/me").status_code == 200
