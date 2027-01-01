from typing import Annotated

from fastapi import Depends, Request

from app.core.config import Settings
from app.core.database import Db
from app.core.errors import forbidden
from app.modules.auth import service
from app.modules.users.models import ADMIN


def session_cookie_name(settings: Settings) -> str:
    # O prefixo __Host- exige HTTPS, indisponível no desenvolvimento local.
    return "__Host-session" if settings.secure_cookies else "session"


def current_auth(request: Request, db: Db) -> service.AuthContext:
    name = session_cookie_name(request.app.state.settings)
    return service.authenticate(db, request.cookies.get(name))


CurrentAuth = Annotated[service.AuthContext, Depends(current_auth)]


def admin_auth(auth: CurrentAuth) -> service.AuthContext:
    if auth.user.role != ADMIN:
        raise forbidden()
    return auth


AdminAuth = Annotated[service.AuthContext, Depends(admin_auth)]
