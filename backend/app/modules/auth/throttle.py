"""Contador de tentativas no PostgreSQL, em transação própria (vale mesmo se a operação falhar)."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import Engine, case, delete
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.security import sha256
from app.modules.auth.models import AuthThrottle


def hit(engine: Engine, key: str, *, limit: int, window: timedelta) -> None:
    now = datetime.now(UTC)
    expired = AuthThrottle.window_start < now - window
    upsert = insert(AuthThrottle).values(key_hash=sha256(key), window_start=now, attempts=1)
    statement = upsert.on_conflict_do_update(
        index_elements=[AuthThrottle.key_hash],
        set_={
            "window_start": case((expired, now), else_=AuthThrottle.window_start),
            "attempts": case((expired, 1), else_=AuthThrottle.attempts + 1),
        },
    ).returning(AuthThrottle.attempts)
    with engine.begin() as connection:
        attempts = connection.execute(statement).scalar_one()
    if attempts > limit:
        raise AppError(429, "too_many_attempts", "Muitas tentativas. Aguarde e tente novamente.")


def clear(db: Session, key: str) -> None:
    # Na transação da requisição: abrir outra conexão aqui poderia esgotar o pool.
    db.execute(delete(AuthThrottle).where(AuthThrottle.key_hash == sha256(key)))
