import uuid

from fastapi import APIRouter

from app.core.database import Db
from app.core.pagination import Page, PageNumber, PageSize
from app.core.periods import PeriodFilter
from app.modules.auth.dependencies import CurrentAuth
from app.modules.catalog.schemas import ProductOut
from app.modules.reports import service
from app.modules.reports.schemas import DashboardOut, SummaryOut

router = APIRouter(tags=["reports"])


@router.get("/dashboard", summary="Visão geral (autenticado)")
def dashboard(auth: CurrentAuth, db: Db) -> DashboardOut:
    return service.dashboard(db, auth)


@router.get("/reports/low-stock", summary="Produtos a repor (autenticado)")
def low_stock(
    auth: CurrentAuth, db: Db, page: PageNumber = 1, page_size: PageSize = 20
) -> Page[ProductOut]:
    items, total = service.low_stock(db, auth, page, page_size)
    return Page(items=items, total=total, page=page, page_size=page_size)


@router.get("/reports/movement-summary", summary="Resumo por período e produto (autenticado)")
def movement_summary(
    auth: CurrentAuth,
    db: Db,
    period: PeriodFilter,
    product_id: uuid.UUID | None = None,
    page: PageNumber = 1,
    page_size: PageSize = 20,
) -> SummaryOut:
    return service.movement_summary(
        db, auth, period=period, product_id=product_id, page=page, page_size=page_size
    )
