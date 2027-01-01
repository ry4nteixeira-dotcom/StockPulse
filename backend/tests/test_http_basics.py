import logging
import uuid

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient


def test_health_reports_ok_without_internal_details(client: TestClient) -> None:
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_request_id_is_generated_by_server_and_ignores_client_value(client: TestClient) -> None:
    response = client.get("/api/v1/health", headers={"X-Request-ID": "forged"})

    assert response.headers["X-Request-ID"] != "forged"
    uuid.UUID(response.headers["X-Request-ID"])


def test_api_responses_carry_security_headers(client: TestClient) -> None:
    headers = client.get("/api/v1/health").headers

    assert headers["X-Content-Type-Options"] == "nosniff"
    assert headers["X-Frame-Options"] == "DENY"
    assert headers["Cache-Control"] == "no-store"


def test_each_request_is_logged_with_its_request_id(
    client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.INFO, logger="stockpulse"):
        response = client.get("/api/v1/health?token=secret-value")

    request_id = response.headers["X-Request-ID"]
    assert f"request_id={request_id}" in caplog.text
    assert "secret-value" not in caplog.text


def test_unknown_route_uses_standard_error_format(client: TestClient) -> None:
    response = client.get("/api/v1/nope")

    assert response.status_code == 404
    assert response.json() == {
        "error": {
            "code": "not_found",
            "message": "Recurso não encontrado.",
            "request_id": response.headers["X-Request-ID"],
        }
    }


def test_validation_error_lists_fields_without_echoing_input(
    app: FastAPI, client: TestClient
) -> None:
    @app.get("/probe/{number}")
    def probe(number: int) -> int:
        return number

    response = client.get("/probe/hunter2")

    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "validation_error"
    assert [field["field"] for field in error["fields"]] == ["number"]
    assert "hunter2" not in response.text


def test_unexpected_error_returns_generic_500_and_logs_detail(
    app: FastAPI, client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    @app.get("/boom")
    def boom() -> None:
        raise RuntimeError("internal detail xyz")

    response = client.get("/boom")

    assert response.status_code == 500
    assert response.json()["error"]["code"] == "internal_error"
    assert response.json()["error"]["request_id"] == response.headers["X-Request-ID"]
    assert "internal detail xyz" not in response.text
    assert "internal detail xyz" in caplog.text
