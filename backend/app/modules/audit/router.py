import uuid
from typing import Annotated

from fastapi import APIRouter, Query

from app.core.database import Db
from app.core.pagination import Page, PageNumber, PageSize
from app.core.periods import PeriodFilter
from app.modules.audit import queries
from app.modules.audit.schemas import AuditOut
from app.modules.auth.dependencies import AdminAuth

router = APIRouter(prefix="/audit-logs", tags=["audit"])

Action = Annotated[str | None, Query(max_length=50, pattern=r"^[a-z_.]+$")]


@router.get("", summary="Consultar a auditoria (admin)")
def list_logs(
    auth: AdminAuth,
    db: Db,
    period: PeriodFilter,
    action: Action = None,
    actor_user_id: uuid.UUID | None = None,
    page: PageNumber = 1,
    page_size: PageSize = 20,
) -> Page[AuditOut]:
    items, total = queries.list_logs(
        db,
        auth.company.id,
        period=period,
        action=action,
        actor_user_id=actor_user_id,
        page=page,
        page_size=page_size,
    )
    return Page(items=items, total=total, page=page, page_size=page_size)
