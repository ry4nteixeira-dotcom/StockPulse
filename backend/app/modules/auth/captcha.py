"""Conferência do Turnstile, o sinal de que há uma pessoa fazendo o cadastro."""

import json
import logging
from urllib.parse import urlencode
from urllib.request import urlopen

from app.core.context import request_id_var
from app.core.errors import AppError

logger = logging.getLogger("stockpulse.captcha")

SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"


def verify(secret: str, token: str | None, ip: str) -> None:
    """Sem confirmação da Cloudflare, o cadastro não segue."""
    if not token:
        raise AppError(422, "captcha_required", "Confirme que você não é um robô.")
    form = urlencode({"secret": secret, "response": token, "remoteip": ip}).encode()
    try:
        with urlopen(SITEVERIFY_URL, data=form, timeout=5) as response:
            passed = json.load(response)["success"] is True
    except (OSError, ValueError, KeyError, TypeError) as error:
        # Só o tipo do erro: o formulário enviado contém o segredo.
        logger.warning(
            "turnstile unavailable: %s request_id=%s", type(error).__name__, request_id_var.get()
        )
        raise AppError(
            503, "captcha_unavailable", "Não foi possível confirmar agora. Tente em instantes."
        ) from error
    if not passed:
        raise AppError(422, "captcha_failed", "A confirmação falhou ou expirou. Confirme de novo.")
