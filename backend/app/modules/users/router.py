import uuid

from fastapi import APIRouter

from app.core.database import Db
from app.core.pagination import Page, PageNumber, PageSize
from app.modules.auth.dependencies import AdminAuth
from app.modules.users import service
from app.modules.users.schemas import AccountOut, PasswordResetIn, UserCreateIn, UserUpdateIn

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", summary="Listar a equipe (admin)")
def list_users(
    auth: AdminAuth, db: Db, page: PageNumber = 1, page_size: PageSize = 20
) -> Page[AccountOut]:
    users, total = service.list_users(db, auth, page, page_size)
    items = [AccountOut.model_validate(user) for user in users]
    return Page(items=items, total=total, page=page, page_size=page_size)


@router.post("", status_code=201, summary="Criar usuário (admin)")
def create_user(data: UserCreateIn, auth: AdminAuth, db: Db) -> AccountOut:
    return AccountOut.model_validate(service.create_user(db, auth, data))


@router.patch("/{user_id}", summary="Alterar nome, papel ou situação (admin)")
def update_user(user_id: uuid.UUID, data: UserUpdateIn, auth: AdminAuth, db: Db) -> AccountOut:
    return AccountOut.model_validate(service.update_user(db, auth, user_id, data))


@router.post(
    "/{user_id}/reset-password", status_code=204, summary="Redefinir a senha de outro (admin)"
)
def reset_password(user_id: uuid.UUID, data: PasswordResetIn, auth: AdminAuth, db: Db) -> None:
    service.reset_password(db, auth, user_id, data)
