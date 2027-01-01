"""Leitura da auditoria. A escrita fica em `service.record`."""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.pagination import count_rows, page_of
from app.core.periods import Period
from app.modules.audit.models import AuditLog
from app.modules.audit.schemas import AuditOut
from app.modules.users.models import User


def list_logs(
    db: Session,
    company_id: uuid.UUID,
    *,
    period: Period,
    action: str | None,
    actor_user_id: uuid.UUID | None,
    page: int,
    page_size: int,
) -> tuple[list[AuditOut], int]:
    statement = (
        select(AuditLog, User.name)
        .outerjoin(User, User.id == AuditLog.actor_user_id)
        .where(AuditLog.company_id == company_id, *period.conditions(AuditLog.created_at))
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
    )
    if action:
        statement = statement.where(AuditLog.action == action)
    if actor_user_id:
        statement = statement.where(AuditLog.actor_user_id == actor_user_id)
    rows = db.execute(page_of(statement, page, page_size))
    computed = "actor_name"
    items = [
        AuditOut(
            actor_name=actor,
            **{name: getattr(log, name) for name in AuditOut.model_fields if name != computed},
        )
        for log, actor in rows
    ]
    return items, count_rows(db, statement)
