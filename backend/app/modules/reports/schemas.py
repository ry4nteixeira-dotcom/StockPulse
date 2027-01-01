import uuid
from datetime import date

from pydantic import BaseModel

from app.core.pagination import Page
from app.modules.inventory.schemas import MovementOut


class DayOut(BaseModel):
    date: date
    entries: int
    exits: int


class DashboardOut(BaseModel):
    products: int
    low_stock: int
    out_of_stock: int
    daily: list[DayOut]
    recent_movements: list[MovementOut]


class Totals(BaseModel):
    entries: int
    exits: int
    adjustments: int


class SummaryItem(Totals):
    product_id: uuid.UUID
    sku: str
    name: str
    movements: int


class SummaryOut(Page[SummaryItem]):
    totals: Totals
