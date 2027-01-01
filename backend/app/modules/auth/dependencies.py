from datetime import timedelta
from typing import Annotated

from fastapi import Depends, Request

from app.core.config import Settings
from app.core.database import Db
from app.core.errors import AppError, forbidden
from app.modules.auth import service, throttle
from app.modules.users.models import ADMIN


def session_cookie_name(settings: Settings) -> str:
    # O prefixo __Host- exige HTTPS, indisponível no desenvolvimento local.
    return "__Host-session" if settings.secure_cookies else "session"


# O que continua liberado com a senha que outra pessoa escolheu.
_BEFORE_PASSWORD_CHANGE = ("/auth/me", "/auth/logout", "/auth/change-password")


def current_auth(request: Request, db: Db) -> service.AuthContext:
    name = session_cookie_name(request.app.state.settings)
    auth = service.authenticate(db, request.cookies.get(name))
    if auth.user.must_change_password and not request.url.path.endswith(_BEFORE_PASSWORD_CHANGE):
        raise AppError(403, "password_change_required", "Troque a senha inicial para continuar.")
    # Sair é sempre permitido, mesmo para quem estourou o limite de escritas.
    writes = request.method not in ("GET", "HEAD", "OPTIONS")
    if writes and not request.url.path.endswith("/auth/logout"):
        state = request.app.state
        # Devolve a conexão antes de pedir outra para o contador.
        db.commit()
        key = f"write:{auth.user.id}"
        if auth.company.is_demo and request.client:
            # Os visitantes dividem a conta da demonstração; o limite é de cada um.
            key += f":{request.client.host}"
        throttle.hit(
            state.engine,
            key,
            limit=state.settings.writes_per_minute,
            window=timedelta(minutes=1),
        )
    return auth


CurrentAuth = Annotated[service.AuthContext, Depends(current_auth)]


def admin_auth(auth: CurrentAuth) -> service.AuthContext:
    if auth.user.role != ADMIN:
        raise forbidden()
    return auth


AdminAuth = Annotated[service.AuthContext, Depends(admin_auth)]
