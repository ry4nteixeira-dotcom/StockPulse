"""Turnstile no cadastro: desligado por padrão; ligado, nada é criado sem a confirmação."""

import io
import json
from collections.abc import Iterator
from urllib.error import URLError
from urllib.parse import parse_qs

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.modules.auth import captcha
from tests.auth_helpers import browser, register, rows
from tests.conftest import MakeApp

SECRET = "turnstile-secret-for-tests"
SITE_KEY = "turnstile-site-key-for-tests"


class Siteverify:
    """Faz o papel da Cloudflare na borda da rede e guarda o que foi enviado."""

    def __init__(self) -> None:
        self.calls: list[dict[str, str]] = []
        self.answer: bytes = json.dumps({"success": True}).encode()
        self.error: Exception | None = None

    def __call__(self, url: str, *, data: bytes, timeout: float) -> io.BytesIO:
        assert url == captcha.SITEVERIFY_URL and timeout > 0
        self.calls.append({key: value[0] for key, value in parse_qs(data.decode()).items()})
        if self.error:
            raise self.error
        return io.BytesIO(self.answer)


@pytest.fixture
def cloudflare(monkeypatch: pytest.MonkeyPatch) -> Iterator[Siteverify]:
    fake = Siteverify()
    monkeypatch.setattr(captcha, "urlopen", fake)
    yield fake


def protected(make_app: MakeApp, **settings: object) -> TestClient:
    values: dict[str, object] = {"turnstile_site_key": SITE_KEY, "turnstile_secret_key": SECRET}
    return browser(make_app(**values | settings))


def companies(db: Engine) -> int:
    return len(rows(db, "SELECT id FROM companies"))


def test_without_keys_registration_asks_for_nothing(
    db: Engine, make_app: MakeApp, cloudflare: Siteverify
) -> None:
    client = browser(make_app())

    assert register(client).status_code == 201
    assert cloudflare.calls == []
    assert client.get("/api/v1/public-config").json()["turnstile_site_key"] is None


def test_the_page_learns_the_site_key_and_never_the_secret(db: Engine, make_app: MakeApp) -> None:
    body = protected(make_app).get("/api/v1/public-config")

    assert body.json()["turnstile_site_key"] == SITE_KEY
    assert SECRET not in body.text


def test_a_confirmed_person_can_register(
    db: Engine, make_app: MakeApp, cloudflare: Siteverify
) -> None:
    response = register(protected(make_app), captcha_token="token-from-widget")

    assert response.status_code == 201
    (call,) = cloudflare.calls
    assert call == {"secret": SECRET, "response": "token-from-widget", "remoteip": "testclient"}


def test_missing_token_creates_nothing(
    db: Engine, make_app: MakeApp, cloudflare: Siteverify
) -> None:
    response = register(protected(make_app))

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "captcha_required"
    assert cloudflare.calls == []
    assert companies(db) == 0


def test_refused_token_creates_nothing(
    db: Engine, make_app: MakeApp, cloudflare: Siteverify
) -> None:
    cloudflare.answer = json.dumps({"success": False}).encode()

    response = register(protected(make_app), captcha_token="used-or-forged")

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "captcha_failed"
    assert companies(db) == 0


@pytest.mark.parametrize("failure", [URLError("no route"), TimeoutError(), None])
def test_registration_stays_closed_when_cloudflare_cannot_answer(
    db: Engine, make_app: MakeApp, cloudflare: Siteverify, failure: Exception | None
) -> None:
    cloudflare.error = failure
    cloudflare.answer = b"<html>oops</html>"

    response = register(protected(make_app), captcha_token="token")

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "captcha_unavailable"
    assert companies(db) == 0


def test_the_attempt_limit_comes_before_the_outside_call(
    db: Engine, make_app: MakeApp, cloudflare: Siteverify
) -> None:
    cloudflare.answer = json.dumps({"success": False}).encode()
    client = protected(make_app, register_attempts_per_ip=1)

    register(client, captcha_token="guess")
    blocked = register(client, captcha_token="guess")

    assert blocked.status_code == 429
    assert len(cloudflare.calls) == 1
