from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.conftest import ORIGIN

PASSWORD = "correct-horse-battery"


def registration(**overrides: object) -> dict[str, object]:
    data: dict[str, object] = {
        "company_name": "Mercearia Alfa",
        "name": "Ana Souza",
        "email": "ana@example.com",
        "password": PASSWORD,
    }
    data.update(overrides)
    return data


def register(client: TestClient, **overrides: object) -> Any:
    return client.post("/api/v1/auth/register", json=registration(**overrides))


def login(client: TestClient, email: str = "ana@example.com", password: str = PASSWORD) -> Any:
    return client.post("/api/v1/auth/login", json={"email": email, "password": password})


def rows(engine: Engine, sql: str) -> list[dict[str, Any]]:
    with engine.connect() as conn:
        return [dict(row) for row in conn.execute(text(sql)).mappings()]


def execute(engine: Engine, sql: str) -> None:
    with engine.begin() as conn:
        conn.execute(text(sql))


def browser(app: Any) -> TestClient:
    return TestClient(app, base_url=ORIGIN, headers={"Origin": ORIGIN})
