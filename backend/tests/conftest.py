import os
from collections.abc import Iterator

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine

from app.core.config import Settings
from app.main import create_app

OWNER_URL = os.environ.get(
    "TEST_OWNER_DATABASE_URL",
    "postgresql+psycopg://stockpulse_owner:dev-owner-password@127.0.0.1:5432/stockpulse_test",
)
APP_URL = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://stockpulse_app:dev-app-password@127.0.0.1:5432/stockpulse_test",
)


def make_settings(**overrides: object) -> Settings:
    values: dict[str, object] = {"database_url": APP_URL, "environment": "test"}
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
