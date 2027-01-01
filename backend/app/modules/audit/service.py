import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any

from sqlalchemy.orm import Session

from app.core.context import request_id_var
from app.modules.audit.models import AuditLog

# Só estes campos entram em before/after: um campo novo não vaza por esquecimento.
_AUDITED_FIELDS = {
    "company": ("name",),
    "user": ("name", "email", "role", "is_active"),
    "category": ("name",),
    "product": (
        "sku",
        "name",
        "description",
        "category_id",
        "cost_price",
        "min_stock",
        "is_active",
    ),
    "movement": (
        "product_id",
        "type",
        "quantity_delta",
        "stock_before",
        "stock_after",
        "reason",
    ),
}


def _to_json(value: object) -> object:
    return str(value) if isinstance(value, uuid.UUID | Decimal) else value


def snapshot(entity_type: str, entity: object) -> dict[str, Any]:
    return {field: _to_json(getattr(entity, field)) for field in _AUDITED_FIELDS[entity_type]}


def record(
    db: Session,
    *,
    company_id: uuid.UUID,
    actor_user_id: uuid.UUID | None,
    action: str,
    entity_type: str,
    entity_id: uuid.UUID,
    before: dict[str, Any] | None = None,
    after: dict[str, Any] | None = None,
    created_at: datetime | None = None,
) -> None:
    """Adiciona o registro à transação da operação: os dois são gravados ou nenhum."""
    db.add(
        AuditLog(
            company_id=company_id,
            actor_user_id=actor_user_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            before=before,
            after=after,
            request_id=request_id_var.get(),
            # Só a manutenção informa a data, ao montar a demonstração.
            **({"created_at": created_at} if created_at else {}),
        )
    )
