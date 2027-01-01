import os
from collections.abc import Callable, Iterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine, text

from app.core.config import Settings
from app.main import create_app
from tests.auth_helpers import ORIGIN
from tests.world import World, build_world

OWNER_URL = os.environ.get(
    "TEST_OWNER_DATABASE_URL",
    "postgresql+psycopg://stockpulse_owner:dev-owner-password@127.0.0.1:5432/stockpulse_test",
)
APP_URL = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://stockpulse_app:dev-app-password@127.0.0.1:5432/stockpulse_test",
)


TABLES = (
    "audit_logs, stock_movements, products, categories, sessions, auth_throttle, users, companies"
)


def alembic_config() -> Config:
    os.environ["MIGRATION_DATABASE_URL"] = OWNER_URL
    return Config(str(Path(__file__).parents[1] / "alembic.ini"))


def make_settings(**overrides: object) -> Settings:
    values: dict[str, object] = {
        "database_url": APP_URL,
        "environment": "test",
        "trusted_origins": [ORIGIN],
    }
    values.update(overrides)
    return Settings(_env_file=None, **values)  # type: ignore[arg-type]


@pytest.fixture
def app() -> FastAPI:
    return create_app(make_settings(allowed_origins=["https://allowed.example"]))


@pytest.fixture
def client(app: FastAPI) -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def owner_engine() -> Iterator[Engine]:
    engine = create_engine(OWNER_URL)
    yield engine
    engine.dispose()


@pytest.fixture
def app_engine() -> Iterator[Engine]:
    engine = create_engine(APP_URL)
    yield engine
    engine.dispose()


@pytest.fixture(scope="session")
def migrated_database() -> None:
    command.upgrade(alembic_config(), "head")


@pytest.fixture
def db(migrated_database: None, owner_engine: Engine) -> Engine:
    """Banco limpo; devolve o engine do dono, para preparar e conferir dados."""
    with owner_engine.begin() as conn:
        conn.execute(text(f"TRUNCATE {TABLES} CASCADE"))
    return owner_engine


MakeApp = Callable[..., FastAPI]


@pytest.fixture
def make_app() -> Iterator[MakeApp]:
    """Cria apps com outras opções e fecha as conexões de todos no fim do teste."""
    apps: list[FastAPI] = []

    def build(**overrides: object) -> FastAPI:
        apps.append(create_app(make_settings(**overrides)))
        return apps[-1]

    yield build
    for built in apps:
        built.state.engine.dispose()


@pytest.fixture
def api_app(db: Engine) -> Iterator[FastAPI]:
    # Limites altos: estes testes criam várias contas a partir do mesmo endereço.
    app = create_app(
        make_settings(
            register_attempts_per_ip=100, login_attempts_per_ip=1000, writes_per_minute=1000
        )
    )
    yield app
    app.state.engine.dispose()


@pytest.fixture
def world(api_app: FastAPI) -> World:
    return build_world(api_app)
