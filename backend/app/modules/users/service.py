"""Gestão da equipe. Toda consulta é limitada à empresa de quem está autenticado."""

import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError, forbidden, not_found
from app.core.pagination import count_rows, page_of
from app.core.security import hash_password
from app.modules.audit import service as audit
from app.modules.auth import service as auth_service
from app.modules.users.models import ADMIN, User
from app.modules.users.schemas import PasswordResetIn, UserCreateIn, UserUpdateIn


def list_users(
    db: Session, auth: auth_service.AuthContext, page: int, page_size: int
) -> tuple[list[User], int]:
    statement = select(User).where(User.company_id == auth.company.id).order_by(User.name, User.id)
    return list(db.scalars(page_of(statement, page, page_size))), count_rows(db, statement)


def create_user(db: Session, auth: auth_service.AuthContext, data: UserCreateIn) -> User:
    auth_service.ensure_not_demo(auth)
    user = User(
        company_id=auth.company.id,
        name=data.name,
        email=data.email,
        password_hash=hash_password(data.password),
        role=data.role,
        must_change_password=True,
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError as error:
        if "uq_users_email_lower" not in str(error.orig):
            raise
        raise AppError(409, "email_taken", "Este e-mail já está cadastrado.") from error
    _record(db, auth, "user.created", user, after=audit.snapshot("user", user))
    return user


def update_user(
    db: Session, auth: auth_service.AuthContext, user_id: uuid.UUID, data: UserUpdateIn
) -> User:
    auth_service.ensure_not_demo(auth)
    changes = data.model_dump(exclude_unset=True)
    admins: list[uuid.UUID] = []
    if "role" in changes or "is_active" in changes:
        admins = _lock_active_admins(db, auth.company.id)
        # Quem perdeu o papel enquanto esperava o bloqueio não conclui a operação.
        if auth.user.id not in admins:
            raise forbidden()

    user = _get_for_update(db, auth.company.id, user_id)
    before = audit.snapshot("user", user)
    for field, value in changes.items():
        setattr(user, field, value)

    removes_admin = user.role != ADMIN or not user.is_active
    if admins == [user.id] and removes_admin:
        raise AppError(409, "last_admin", "A empresa precisa de ao menos um administrador ativo.")

    if user.role != before["role"]:
        _record(
            db,
            auth,
            "user.role_changed",
            user,
            before={"role": before["role"]},
            after={"role": user.role},
        )
    if user.is_active != before["is_active"]:
        action = "user.activated" if user.is_active else "user.deactivated"
        _record(
            db,
            auth,
            action,
            user,
            before={"is_active": before["is_active"]},
            after={"is_active": user.is_active},
        )
        if not user.is_active:
            auth_service.end_sessions(db, user.id)
    if user.name != before["name"]:
        _record(
            db,
            auth,
            "user.updated",
            user,
            before={"name": before["name"]},
            after={"name": user.name},
        )
    return user


def reset_password(
    db: Session, auth: auth_service.AuthContext, user_id: uuid.UUID, data: PasswordResetIn
) -> None:
    auth_service.ensure_not_demo(auth)
    user = _get_for_update(db, auth.company.id, user_id)
    # A própria senha só muda informando a atual: uma sessão roubada não basta.
    if user.id == auth.user.id:
        raise AppError(
            409, "use_change_password", "Para trocar a sua senha, use a tela Minha conta."
        )
    user.password_hash = hash_password(data.password)
    user.must_change_password = True
    auth_service.end_sessions(db, user.id)
    _record(db, auth, "user.password_reset", user)


def _lock_active_admins(db: Session, company_id: uuid.UUID) -> list[uuid.UUID]:
    # Serializa mudanças de papel: dois admins não conseguem se rebaixar ao mesmo tempo.
    # FOR NO KEY UPDATE não bloqueia os registros de auditoria que citam estes usuários.
    statement = (
        select(User.id)
        .where(User.company_id == company_id, User.role == ADMIN, User.is_active)
        .order_by(User.id)
        .with_for_update(key_share=True)
    )
    return list(db.scalars(statement))


def _get_for_update(db: Session, company_id: uuid.UUID, user_id: uuid.UUID) -> User:
    user = db.scalar(
        select(User)
        .where(User.id == user_id, User.company_id == company_id)
        .with_for_update(key_share=True)
        .execution_options(populate_existing=True)
    )
    if user is None:
        raise not_found()
    return user


def _record(
    db: Session,
    auth: auth_service.AuthContext,
    action: str,
    user: User,
    before: dict[str, object] | None = None,
    after: dict[str, object] | None = None,
) -> None:
    audit.record(
        db,
        company_id=auth.company.id,
        actor_user_id=auth.user.id,
        action=action,
        entity_type="user",
        entity_id=user.id,
        before=before,
        after=after,
    )
