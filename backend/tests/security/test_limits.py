from collections.abc import Iterator

from fastapi.testclient import TestClient
from sqlalchemy import Engine
from sqlalchemy.orm import Session

from app import maintenance
from tests.auth_helpers import browser, login, register, rows
from tests.conftest import MakeApp


def signed_up(make_app: MakeApp, **settings: object) -> TestClient:
    client = browser(make_app(**settings))
    assert register(client).status_code == 201
    return client


def test_writes_are_limited_per_user_and_reads_are_not(db: Engine, make_app: MakeApp) -> None:
    client = signed_up(make_app, writes_per_minute=3)

    statuses = [
        client.post("/api/v1/categories", json={"name": f"Categoria {n}"}).status_code
        for n in range(5)
    ]

    assert statuses == [201, 201, 201, 429, 429]
    assert client.get("/api/v1/categories").status_code == 200
    assert len(rows(db, "SELECT id FROM categories")) == 3


def test_oversized_body_is_refused_before_anything_happens(db: Engine, make_app: MakeApp) -> None:
    client = signed_up(make_app)
    huge = b'{"name": "' + b"a" * 70_000 + b'"}'

    def in_pieces() -> Iterator[bytes]:
        for start in range(0, len(huge), 8_000):
            yield huge[start : start + 8_000]

    headers = {"Content-Type": "application/json"}
    for content in (huge, in_pieces()):  # com e sem Content-Length
        response = client.post("/api/v1/categories", content=content, headers=headers)
        assert response.status_code == 413
        assert response.json()["error"]["code"] == "payload_too_large"
    assert rows(db, "SELECT id FROM categories") == []


def config_of(make_app: MakeApp, **settings: object) -> dict[str, object]:
    client = browser(make_app(**settings))
    return dict(client.get("/api/v1/public-config").json())


def test_demo_accounts_are_published_only_when_the_demo_is_on(
    db: Engine, make_app: MakeApp
) -> None:
    assert config_of(make_app) == {
        "registration_enabled": True,
        "turnstile_site_key": None,
        "retention_days": None,
        "demo": [],
    }

    body = config_of(make_app, demo_enabled=True, retention_days=7, registration_enabled=False)

    assert (body["registration_enabled"], body["retention_days"]) == (False, 7)
    assert body["demo"] == [
        {"role": account.role, "email": account.email, "password": maintenance.DEMO_PASSWORD}
        for account in maintenance.DEMO_ACCOUNTS
    ]


SECRET = "a-shared-secret-between-worker-and-api-0001"


def test_with_a_proxy_secret_direct_calls_are_refused(db: Engine, make_app: MakeApp) -> None:
    app = make_app(proxy_secret=SECRET)
    client = browser(app)

    assert client.get("/api/v1/public-config").status_code == 403
    assert client.get("/api/v1/health").status_code == 200
    wrong = client.get("/api/v1/public-config", headers={"X-Proxy-Secret": "guess"})
    assert wrong.status_code == 403
    right = client.get("/api/v1/public-config", headers={"X-Proxy-Secret": SECRET})
    assert right.status_code == 200


def test_client_address_from_the_proxy_drives_the_limits(db: Engine, make_app: MakeApp) -> None:
    app = make_app(proxy_secret=SECRET, register_attempts_per_ip=1)
    client = browser(app)

    def sign_up(address: str, email: str) -> int:
        client.headers.update({"X-Proxy-Secret": SECRET, "X-Client-IP": address})
        return int(register(client, email=email).status_code)

    assert sign_up("203.0.113.1", "a@example.com") == 201
    assert sign_up("203.0.113.1", "b@example.com") == 429
    assert sign_up("203.0.113.2", "c@example.com") == 201


def test_client_address_is_ignored_without_a_proxy(db: Engine, make_app: MakeApp) -> None:
    client = browser(make_app(register_attempts_per_ip=1))

    client.headers["X-Client-IP"] = "203.0.113.1"
    assert register(client, email="a@example.com").status_code == 201
    client.headers["X-Client-IP"] = "203.0.113.2"
    assert register(client, email="b@example.com").status_code == 429


def test_signing_out_always_works(db: Engine, make_app: MakeApp) -> None:
    client = signed_up(make_app, writes_per_minute=1)
    client.post("/api/v1/categories", json={"name": "Ferragens"})
    assert client.post("/api/v1/categories", json={"name": "Elétrica"}).status_code == 429

    assert client.post("/api/v1/auth/logout").status_code == 204


def test_demo_addresses_are_reserved(db: Engine, make_app: MakeApp) -> None:
    client = browser(make_app(register_attempts_per_ip=10))
    taken = "Admin@DEMO.example.com"

    assert register(client, email=taken).status_code == 422
    assert register(client).status_code == 201
    response = client.post(
        "/api/v1/users",
        json={"name": "Xavier", "email": taken, "password": "a" * 12, "role": "operator"},
    )
    assert response.status_code == 422
    assert len(rows(db, "SELECT id FROM users")) == 1


def test_demo_visitors_do_not_share_one_write_limit(
    db: Engine, owner_engine: Engine, make_app: MakeApp
) -> None:
    """Todos entram com a mesma conta: um visitante não pode travar os outros."""
    with Session(owner_engine) as owner:
        maintenance.reset_demo(owner)
        owner.commit()
    app = make_app(proxy_secret=SECRET, writes_per_minute=1)

    def visitor(address: str) -> TestClient:
        client = browser(app)
        client.headers.update({"X-Proxy-Secret": SECRET, "X-Client-IP": address})
        account = maintenance.DEMO_ACCOUNTS[0]
        assert login(client, account.email, maintenance.DEMO_PASSWORD).status_code == 200
        return client

    first, second = visitor("203.0.113.1"), visitor("203.0.113.2")

    assert first.post("/api/v1/categories", json={"name": "Um"}).status_code == 201
    assert first.post("/api/v1/categories", json={"name": "Dois"}).status_code == 429
    assert second.post("/api/v1/categories", json={"name": "Três"}).status_code == 201
