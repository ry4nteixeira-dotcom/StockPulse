import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from tests.conftest import make_settings


def test_wildcard_origin_is_rejected() -> None:
    with pytest.raises(ValidationError, match="wildcard"):
        make_settings(allowed_origins=["*"])


def test_allowed_origins_default_to_none() -> None:
    assert make_settings().allowed_origins == []


def test_database_password_is_not_exposed_in_repr() -> None:
    assert "dev-app-password" not in repr(make_settings())


def test_cors_headers_only_for_listed_origins(client: TestClient) -> None:
    allowed = client.get("/api/v1/health", headers={"Origin": "https://allowed.example"})
    other = client.get("/api/v1/health", headers={"Origin": "https://evil.example"})

    assert allowed.headers["access-control-allow-origin"] == "https://allowed.example"
    assert "access-control-allow-origin" not in other.headers


@pytest.mark.parametrize("password", ["dev-app-password", "ci-superuser-password"])
def test_production_refuses_the_public_development_passwords(password: str) -> None:
    url = f"postgresql+psycopg://stockpulse_app:{password}@db.example:5432/stockpulse"

    with pytest.raises(ValidationError, match="development password"):
        make_settings(environment="production", database_url=url)


def test_production_requires_trusted_origins() -> None:
    url = "postgresql+psycopg://stockpulse_app:a-long-random-value@db.example:5432/stockpulse"

    with pytest.raises(ValidationError, match="TRUSTED_ORIGINS"):
        make_settings(environment="production", database_url=url, trusted_origins=[])


def test_production_requires_a_strong_proxy_secret() -> None:
    url = "postgresql+psycopg://stockpulse_app:a-long-random-value@db.example:5432/stockpulse"
    base: dict[str, object] = {
        "environment": "production",
        "database_url": url,
        "trusted_origins": ["https://stockpulse.example"],
    }

    for secret in (None, "short"):
        with pytest.raises(ValidationError, match="PROXY_SECRET"):
            make_settings(**base, proxy_secret=secret)
    assert make_settings(**base, proxy_secret="x" * 32).proxy_secret is not None


@pytest.mark.parametrize("only", ["turnstile_site_key", "turnstile_secret_key"])
def test_turnstile_needs_both_keys(only: str) -> None:
    with pytest.raises(ValidationError, match="TURNSTILE"):
        make_settings(**{only: "some-key"})


def test_blank_turnstile_keys_mean_disabled() -> None:
    settings = make_settings(turnstile_site_key="", turnstile_secret_key="")

    assert (settings.turnstile_site_key, settings.turnstile_secret_key) == (None, None)


def test_production_refuses_the_public_turnstile_test_secret() -> None:
    url = "postgresql+psycopg://stockpulse_app:a-long-random-value@db.example:5432/stockpulse"

    with pytest.raises(ValidationError, match="test key"):
        make_settings(
            environment="production",
            database_url=url,
            proxy_secret="x" * 32,
            turnstile_site_key="1x00000000000000000000AA",
            turnstile_secret_key="1x0000000000000000000000000000000AA",
        )
