"""Somente leitura, sempre limitada à empresa de quem está autenticado."""

import uuid
from datetime import datetime, timedelta
from decimal import Decimal
from typing import Any

from sqlalchemy import ColumnElement, func, select
from sqlalchemy.orm import Session

from app.core.pagination import count_rows, page_of
from app.core.periods import BUSINESS_TZ, Period, start_of
from app.modules.auth.service import AuthContext
from app.modules.catalog.models import Product
from app.modules.catalog.schemas import ProductOut
from app.modules.catalog.service import product_out, product_query
from app.modules.inventory import service as inventory
from app.modules.inventory.models import StockMovement
from app.modules.reports.schemas import DashboardOut, DayOut, SummaryItem, SummaryOut, Totals

CHART_DAYS = 30


def _sum(movement_type: str, value: Any = StockMovement.quantity_delta) -> ColumnElement[int]:
    return func.coalesce(func.sum(value).filter(StockMovement.type == movement_type), 0)


def _entries_exits_adjustments() -> tuple[ColumnElement[int], ...]:
    return (
        _sum("in").label("entries"),
        _sum("out", -StockMovement.quantity_delta).label("exits"),
        _sum("adjustment").label("adjustments"),
    )


def dashboard(db: Session, auth: AuthContext) -> DashboardOut:
    active = (Product.company_id == auth.company.id, Product.is_active)
    products, low, out, value = db.execute(
        select(
            func.count(),
            func.count().filter(Product.current_stock < Product.min_stock),
            func.count().filter(Product.current_stock == 0),
            func.coalesce(func.sum(Product.current_stock * Product.cost_price), 0),
        ).where(*active)
    ).one()
    recent, _ = inventory.list_movements(
        db, auth, product_id=None, movement_type=None, period=Period(), page=1, page_size=5
    )
    return DashboardOut(
        products=products,
        low_stock=low,
        out_of_stock=out,
        stock_value=Decimal(value).quantize(Decimal("0.01")),
        daily=_daily(db, auth),
        recent_movements=recent,
    )


def _daily(db: Session, auth: AuthContext) -> list[DayOut]:
    today = datetime.now(BUSINESS_TZ).date()
    first = today - timedelta(days=CHART_DAYS - 1)
    day = func.date(func.timezone(BUSINESS_TZ.key, StockMovement.created_at)).label("day")
    entries, exits, _ = _entries_exits_adjustments()
    rows = db.execute(
        select(day, entries, exits)
        .where(
            StockMovement.company_id == auth.company.id,
            StockMovement.created_at >= start_of(first),
        )
        .group_by(day)
    )
    found = {row.day: row for row in rows}
    days = [first + timedelta(days=offset) for offset in range(CHART_DAYS)]
    return [
        DayOut(
            date=current,
            entries=found[current].entries if current in found else 0,
            exits=found[current].exits if current in found else 0,
        )
        for current in days
    ]


def low_stock(
    db: Session, auth: AuthContext, page: int, page_size: int
) -> tuple[list[ProductOut], int]:
    statement = (
        product_query(auth)
        .where(Product.is_active, Product.current_stock < Product.min_stock)
        # Esgotados primeiro; depois, quem tem mais unidades faltando.
        .order_by(
            (Product.current_stock == 0).desc(),
            (Product.min_stock - Product.current_stock).desc(),
            func.lower(Product.name),
            Product.id,
        )
    )
    rows = db.execute(page_of(statement, page, page_size))
    items = [product_out(product, category) for product, category in rows]
    return items, count_rows(db, statement)


def movement_summary(
    db: Session,
    auth: AuthContext,
    *,
    period: Period,
    product_id: uuid.UUID | None,
    page: int,
    page_size: int,
) -> SummaryOut:
    conditions = [
        StockMovement.company_id == auth.company.id,
        *period.conditions(StockMovement.created_at),
    ]
    if product_id:
        conditions.append(StockMovement.product_id == product_id)
    sums = _entries_exits_adjustments()
    statement = (
        select(
            Product.id.label("product_id"),
            Product.sku,
            Product.name,
            *sums,
            func.count().label("movements"),
        )
        .join(Product, Product.id == StockMovement.product_id)
        .where(*conditions)
        .group_by(Product.id)
        .order_by(func.lower(Product.name), Product.id)
    )
    rows = db.execute(page_of(statement, page, page_size))
    totals = db.execute(select(*sums).where(*conditions)).one()
    return SummaryOut(
        items=[SummaryItem.model_validate(row, from_attributes=True) for row in rows],
        total=count_rows(db, statement),
        page=page,
        page_size=page_size,
        totals=Totals.model_validate(totals, from_attributes=True),
    )
