from collections.abc import Iterator

import pytest
from fastapi import FastAPI
from sqlalchemy import Engine
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session

from app import cli, maintenance
from tests.auth_helpers import browser, execute, login, register, rows
from tests.conftest import APP_URL
from tests.inventory.helpers import assert_history_matches_stock
from tests.world import World

TABLES = ("companies", "users", "categories", "products", "stock_movements", "audit_logs")


@pytest.fixture
def owner(db: Engine) -> Iterator[Session]:
    with Session(db) as session:
        yield session


def counts(db: Engine) -> dict[str, int]:
    return {table: rows(db, f"SELECT count(*) AS n FROM {table}")[0]["n"] for table in TABLES}


def test_demo_company_has_accounts_that_work_and_consistent_history(
    api_app: FastAPI, owner: Session, db: Engine
) -> None:
    maintenance.reset_demo(owner)
    owner.commit()

    for account in maintenance.DEMO_ACCOUNTS:
        client = browser(api_app)
        response = login(client, account.email, maintenance.DEMO_PASSWORD)
        assert response.status_code == 200, response.text
        assert response.json()["company"]["is_demo"] is True
        assert response.json()["user"]["role"] == account.role
    dashboard = client.get("/api/v1/dashboard").json()
    assert dashboard["low_stock"] > 0 and dashboard["out_of_stock"] > 0
    assert sum(day["exits"] for day in dashboard["daily"]) > 0
    for product in rows(db, "SELECT id FROM products"):
        assert_history_matches_stock(db, str(product["id"]))


def test_reset_restores_the_demo_and_leaves_others_alone(
    world: World, owner: Session, db: Engine
) -> None:
    others = counts(db)
    maintenance.reset_demo(owner)
    owner.commit()
    seeded = counts(db)
    execute(db, "UPDATE products SET name = 'rabisco' WHERE sku = 'PAR-M8'")

    maintenance.reset_demo(owner)
    owner.commit()

    assert counts(db) == seeded
    assert rows(db, "SELECT id FROM products WHERE name = 'rabisco'") == []
    assert seeded["companies"] == others["companies"] + 1
    assert world.admin.get("/api/v1/auth/me").status_code == 200


def test_purge_removes_only_old_companies(world: World, owner: Session, db: Engine) -> None:
    maintenance.reset_demo(owner)
    owner.commit()
    product = world.rival.post("/api/v1/products", json={"sku": "X", "name": "Xis"}).json()
    world.rival.post(
        "/api/v1/movements/in",
        json={"product_id": product["id"], "quantity": 1, "reason": "teste"},
    )
    execute(
        db,
        "UPDATE companies SET created_at = now() - interval '8 days'"
        " WHERE name = 'Mercado Beta' OR is_demo",
    )

    removed = maintenance.purge_expired(owner, days=7)
    owner.commit()

    assert removed == 1
    names = {row["name"] for row in rows(db, "SELECT name FROM companies")}
    assert "Mercado Beta" not in names and "Mercearia Alfa" in names and len(names) == 2
    assert world.rival.get("/api/v1/auth/me").status_code == 401
    assert world.admin.get("/api/v1/auth/me").status_code == 200


def test_purge_clears_expired_sessions_and_old_counters(
    world: World, owner: Session, db: Engine
) -> None:
    execute(db, "UPDATE sessions SET expires_at = now() - interval '1 minute'")
    execute(db, "UPDATE auth_throttle SET window_start = now() - interval '2 days'")

    assert maintenance.purge_expired(owner, days=7) == 0
    owner.commit()

    assert rows(db, "SELECT id FROM sessions") == []
    assert rows(db, "SELECT key_hash FROM auth_throttle") == []


@pytest.mark.parametrize("days", [0, -1])
def test_purge_refuses_to_erase_everything(owner: Session, days: int) -> None:
    with pytest.raises(ValueError):
        maintenance.purge_expired(owner, days=days)


def test_operator_of_the_server_can_recover_an_admin(
    api_app: FastAPI, owner: Session, db: Engine
) -> None:
    client = browser(api_app)
    register(client)

    maintenance.reset_password(owner, "ANA@example.com", "recovered-password")
    owner.commit()

    assert client.get("/api/v1/auth/me").status_code == 401
    assert login(browser(api_app), password="recovered-password").status_code == 200
    (log,) = rows(db, "SELECT * FROM audit_logs WHERE action = 'user.password_reset'")
    assert log["actor_user_id"] is None


@pytest.mark.parametrize(
    ("email", "password"),
    [("nobody@example.com", "recovered-password"), ("ana@example.com", "short")],
)
def test_password_recovery_refuses_bad_input(
    api_app: FastAPI, owner: Session, email: str, password: str
) -> None:
    register(browser(api_app))

    with pytest.raises(ValueError):
        maintenance.reset_password(owner, email, password)


def test_command_errors_do_not_print_query_values(
    db: Engine, owner: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Na publicação o comando roda em logs públicos: o erro não pode trazer os valores."""
    maintenance.reset_demo(owner)
    owner.commit()
    # O papel da API não pode apagar a auditoria: o comando falha no meio.
    monkeypatch.setenv("MIGRATION_DATABASE_URL", APP_URL)

    with pytest.raises(DBAPIError) as failure:
        cli.main(["reset-demo"])

    assert "SQL parameters hidden" in str(failure.value)


def test_password_set_from_the_command_line_must_be_changed(
    world: World, db: Engine, owner: Session
) -> None:
    maintenance.reset_password(owner, "bruno@example.com", "set-by-the-maintainer")
    owner.commit()

    (row,) = rows(db, "SELECT must_change_password FROM users WHERE email = 'bruno@example.com'")
    assert row["must_change_password"] is True
