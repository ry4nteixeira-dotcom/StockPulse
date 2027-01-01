"""Formato único de erro: {"error": {"code", "message", "fields"?, "request_id"}}."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app.core.context import request_id_var

_HTTP_ERRORS = {
    404: ("not_found", "Recurso não encontrado."),
    405: ("method_not_allowed", "Método não permitido."),
}


def error_response(
    status: int, code: str, message: str, fields: list[dict[str, str]] | None = None
) -> JSONResponse:
    error: dict[str, object] = {
        "code": code,
        "message": message,
        "request_id": request_id_var.get(),
    }
    if fields is not None:
        error["fields"] = fields
    return JSONResponse({"error": error}, status_code=status)


async def _handle_http_error(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, HTTPException)  # noqa: S101 - registrado só para este tipo
    code, message = _HTTP_ERRORS.get(exc.status_code, ("http_error", "Requisição inválida."))
    response = error_response(exc.status_code, code, message)
    response.headers.update(exc.headers or {})
    return response


async def _handle_validation_error(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, RequestValidationError)  # noqa: S101
    # Só o nome do campo e o motivo: o valor enviado nunca volta na resposta.
    fields = [
        {"field": ".".join(str(part) for part in err["loc"][1:]), "message": err["msg"]}
        for err in exc.errors()
    ]
    return error_response(422, "validation_error", "Dados inválidos.", fields)


def register_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(HTTPException, _handle_http_error)
    app.add_exception_handler(RequestValidationError, _handle_validation_error)
