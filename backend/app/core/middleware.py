import hmac
import ipaddress
import logging
import time
import uuid

from starlette.datastructures import Headers, MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.context import request_id_var
from app.core.errors import error_response

logger = logging.getLogger("stockpulse.request")

_RESPONSE_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Cache-Control": "no-store",
}


class RequestContextMiddleware:
    """Gera o request_id, registra a requisição e converte falhas em 500 genérico."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request_id = str(uuid.uuid4())
        token = request_id_var.set(request_id)
        started = time.perf_counter()
        status = 500
        response_started = False

        async def send_with_headers(message: Message) -> None:
            nonlocal status, response_started
            if message["type"] == "http.response.start":
                status = message["status"]
                response_started = True
                headers = MutableHeaders(scope=message)
                headers["X-Request-ID"] = request_id
                for name, value in _RESPONSE_HEADERS.items():
                    headers[name] = value
            await send(message)

        try:
            await self.app(scope, receive, send_with_headers)
        except Exception:
            logger.exception("unhandled error request_id=%s", request_id)
            if response_started:
                raise
            response = error_response(500, "internal_error", "Erro interno. Tente novamente.")
            await response(scope, receive, send_with_headers)
        finally:
            # Apenas o caminho: a query string pode conter dados sensíveis.
            logger.info(
                "request_id=%s method=%s path=%s status=%s duration_ms=%.0f",
                request_id,
                scope["method"],
                scope["path"],
                status,
                (time.perf_counter() - started) * 1000,
            )
            request_id_var.reset(token)


_SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


class TrustedOriginMiddleware:
    """Bloqueia escritas vindas de outra origem (CSRF). Navegadores sempre enviam Origin."""

    def __init__(self, app: ASGIApp, trusted_origins: list[str]) -> None:
        self.app = app
        self.trusted = frozenset(trusted_origins)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        is_write = scope["type"] == "http" and scope["method"] not in _SAFE_METHODS
        if is_write and Headers(scope=scope).get("origin") not in self.trusted:
            response = error_response(403, "origin_not_allowed", "Origem não permitida.")
            await response(scope, receive, send)
            return
        await self.app(scope, receive, send)


# O maior corpo legítimo (produto com descrição) tem poucos KB.
MAX_BODY_BYTES = 64 * 1024


class BodyLimitMiddleware:
    """Recusa corpos grandes antes de interpretá-los, com ou sem Content-Length."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["method"] in _SAFE_METHODS:
            await self.app(scope, receive, send)
            return

        body = bytearray()
        more = True
        while more:
            message = await receive()
            if message["type"] != "http.request":
                return
            body += message.get("body", b"")
            more = message.get("more_body", False)
            if len(body) > MAX_BODY_BYTES:
                response = error_response(413, "payload_too_large", "Requisição grande demais.")
                await response(scope, receive, send)
                return

        pending: list[Message] = [{"type": "http.request", "body": bytes(body)}]

        async def replay() -> Message:
            return pending.pop() if pending else await receive()

        await self.app(scope, replay, send)


class ProxyMiddleware:
    """Com um segredo configurado, só o proxy do frontend é atendido, e ele diz quem chama."""

    def __init__(self, app: ASGIApp, secret: str, open_paths: frozenset[str]) -> None:
        self.app = app
        self.secret = secret.encode()
        self.open_paths = open_paths

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["path"] in self.open_paths:
            await self.app(scope, receive, send)
            return

        headers = Headers(scope=scope)
        given = headers.get("x-proxy-secret", "").encode()
        if not hmac.compare_digest(given, self.secret):
            response = error_response(403, "forbidden", "Acesso não permitido.")
            await response(scope, receive, send)
            return
        try:
            address = str(ipaddress.ip_address(headers.get("x-client-ip", "")))
        except ValueError:
            pass
        else:
            scope = {**scope, "client": (address, 0)}
        await self.app(scope, receive, send)
