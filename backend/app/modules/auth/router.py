from fastapi import APIRouter, Request, Response

from app.core.database import Db
from app.modules.auth import service
from app.modules.auth.dependencies import CurrentAuth, session_cookie_name
from app.modules.auth.schemas import ChangePasswordIn, CompanyOut, LoginIn, MeOut, RegisterIn
from app.modules.users.models import Company, User
from app.modules.users.schemas import UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def _me(user: User, company: Company) -> MeOut:
    return MeOut(user=UserOut.model_validate(user), company=CompanyOut.model_validate(company))


def _set_cookie(request: Request, response: Response, token: str) -> None:
    settings = request.app.state.settings
    response.set_cookie(
        session_cookie_name(settings),
        token,
        max_age=int(service.SESSION_LIFETIME.total_seconds()),
        httponly=True,
        secure=settings.secure_cookies,
        samesite="lax",
        path="/",
    )


@router.post("/register", status_code=201, summary="Cadastrar empresa e administrador (público)")
def register(data: RegisterIn, request: Request, response: Response, db: Db) -> MeOut:
    state = request.app.state
    user, company, token = service.register(
        db, state.engine, state.settings, data, _client_ip(request)
    )
    _set_cookie(request, response, token)
    return _me(user, company)


@router.post("/login", summary="Entrar (público)")
def login(data: LoginIn, request: Request, response: Response, db: Db) -> MeOut:
    state = request.app.state
    user, company, token = service.login(
        db, state.engine, state.settings, data, _client_ip(request)
    )
    _set_cookie(request, response, token)
    return _me(user, company)


@router.get("/me", summary="Usuário atual (autenticado)")
def me(auth: CurrentAuth) -> MeOut:
    return _me(auth.user, auth.company)


@router.post("/change-password", status_code=204, summary="Trocar a própria senha (autenticado)")
def change_password(
    data: ChangePasswordIn, auth: CurrentAuth, request: Request, response: Response, db: Db
) -> None:
    state = request.app.state
    token = service.change_password(db, state.engine, state.settings, auth, data)
    _set_cookie(request, response, token)


@router.post("/logout", status_code=204, summary="Sair (autenticado)")
def logout(auth: CurrentAuth, request: Request, response: Response, db: Db) -> None:
    service.logout(db, auth)
    settings = request.app.state.settings
    response.delete_cookie(
        session_cookie_name(settings),
        path="/",
        secure=settings.secure_cookies,
        httponly=True,
        samesite="lax",
    )
