from collections.abc import Iterator

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.main import create_app
from tests.auth_helpers import browser
from tests.conftest import make_settings


@pytest.fixture
def auth_app(db: Engine) -> FastAPI:
    return create_app(make_settings())


@pytest.fixture
def client(auth_app: FastAPI) -> Iterator[TestClient]:
    with browser(auth_app) as test_client:
        yield test_client
