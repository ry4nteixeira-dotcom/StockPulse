from collections.abc import Iterator

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from tests.auth_helpers import browser
from tests.conftest import MakeApp


@pytest.fixture
def auth_app(db: Engine, make_app: MakeApp) -> FastAPI:
    return make_app()


@pytest.fixture
def client(auth_app: FastAPI) -> Iterator[TestClient]:
    with browser(auth_app) as test_client:
        yield test_client
