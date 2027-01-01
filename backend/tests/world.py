"""Cenário comum: duas empresas, com admin e operador na primeira."""

from dataclasses import dataclass
from typing import cast

from fastapi import FastAPI
from fastapi.testclient import TestClient

from tests.auth_helpers import PASSWORD, browser, execute, login, register

OPERATOR_EMAIL = "bruno@example.com"


@dataclass
class World:
    app: FastAPI
    admin: TestClient
    operator: TestClient
    anonymous: TestClient
    # Administrador de outra empresa: nada dela pode ser visto pela primeira, e vice-versa.
    rival: TestClient


def add_user(
    admin: TestClient,
    email: str,
    role: str = "operator",
    name: str = "Bruno Lima",
    *,
    keep_initial_password: bool = False,
) -> str:
    response = admin.post(
        "/api/v1/users",
        json={"name": name, "email": email, "password": PASSWORD, "role": role},
    )
    assert response.status_code == 201, response.text
    user_id = str(response.json()["id"])
    if not keep_initial_password:
        # A troca obrigatória tem testes próprios; os outros começam depois dela.
        execute(
            cast(FastAPI, admin.app).state.engine,
            f"UPDATE users SET must_change_password = false WHERE id = '{user_id}'",
        )
    return user_id


def signed_in(app: FastAPI, email: str, password: str = PASSWORD) -> TestClient:
    client = browser(app)
    response = login(client, email, password)
    assert response.status_code == 200, response.text
    return client


def build_world(app: FastAPI) -> World:
    admin = browser(app)
    assert register(admin).status_code == 201
    add_user(admin, OPERATOR_EMAIL)
    rival = browser(app)
    assert (
        register(
            rival, company_name="Mercado Beta", name="Rita Prado", email="rita@example.com"
        ).status_code
        == 201
    )
    return World(app, admin, signed_in(app, OPERATOR_EMAIL), browser(app), rival)


def add_category(admin: TestClient, name: str = "Ferragens") -> str:
    response = admin.post("/api/v1/categories", json={"name": name})
    assert response.status_code == 201, response.text
    return str(response.json()["id"])


def add_product(admin: TestClient, sku: str = "PAR-M8", **fields: object) -> str:
    payload = {"sku": sku, "name": "Parafuso sextavado M8", **fields}
    response = admin.post("/api/v1/products", json=payload)
    assert response.status_code == 201, response.text
    return str(response.json()["id"])
