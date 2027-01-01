import uuid
from typing import Annotated

from fastapi import APIRouter, Header, Query

from app.core.database import Db
from app.core.pagination import Page, PageNumber, PageSize
from app.core.periods import PeriodFilter
from app.modules.auth.dependencies import AdminAuth, CurrentAuth
from app.modules.inventory import service
from app.modules.inventory.schemas import AdjustmentIn, MovementIn, MovementOut, MovementType

router = APIRouter(prefix="/movements", tags=["movements"])

# Opcional: com a mesma chave, reenviar o pedido não registra outra movimentação.
IdempotencyKey = Annotated[uuid.UUID | None, Header()]


@router.get("", summary="Histórico de movimentações (autenticado)")
def list_movements(
    auth: CurrentAuth,
    db: Db,
    period: PeriodFilter,
    product_id: uuid.UUID | None = None,
    movement_type: Annotated[MovementType | None, Query(alias="type")] = None,
    page: PageNumber = 1,
    page_size: PageSize = 20,
) -> Page[MovementOut]:
    items, total = service.list_movements(
        db,
        auth,
        product_id=product_id,
        movement_type=movement_type,
        period=period,
        page=page,
        page_size=page_size,
    )
    return Page(items=items, total=total, page=page, page_size=page_size)


@router.post("/in", status_code=201, summary="Registrar entrada (autenticado)")
def register_entry(
    data: MovementIn, auth: CurrentAuth, db: Db, idempotency_key: IdempotencyKey = None
) -> MovementOut:
    return service.register_entry(db, auth, data, idempotency_key)


@router.post("/out", status_code=201, summary="Registrar saída (autenticado)")
def register_exit(
    data: MovementIn, auth: CurrentAuth, db: Db, idempotency_key: IdempotencyKey = None
) -> MovementOut:
    return service.register_exit(db, auth, data, idempotency_key)


@router.post("/adjustment", status_code=201, summary="Ajustar por contagem (admin)")
def register_adjustment(
    data: AdjustmentIn, auth: AdminAuth, db: Db, idempotency_key: IdempotencyKey = None
) -> MovementOut:
    return service.register_adjustment(db, auth, data, idempotency_key)
