import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

from app.core.schemas import StrictInput
from app.modules.catalog.schemas import MAX_QUANTITY

MovementType = Literal["in", "out", "adjustment"]
Reason = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=300)]
# strict: quantidade é número inteiro, não "5", 5.0 ou true.
Quantity = Annotated[int, Field(strict=True, ge=1, le=MAX_QUANTITY)]
Count = Annotated[int, Field(strict=True, ge=0, le=MAX_QUANTITY)]


class MovementIn(StrictInput):
    product_id: uuid.UUID
    quantity: Quantity
    reason: Reason


class AdjustmentIn(StrictInput):
    product_id: uuid.UUID
    counted_quantity: Count
    # O saldo que estava na tela: se mudou, o ajuste é recusado.
    expected_stock: Count
    reason: Reason


class MovementOut(BaseModel):
    id: uuid.UUID
    type: MovementType
    quantity_delta: int
    stock_before: int
    stock_after: int
    reason: str
    created_at: datetime
    product_id: uuid.UUID
    product_name: str
    product_sku: str
    user_name: str
