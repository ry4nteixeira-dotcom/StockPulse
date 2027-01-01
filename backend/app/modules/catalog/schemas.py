import uuid
from decimal import Decimal
from typing import Annotated, ClassVar

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints

from app.core.schemas import StrictInput, StrictPatch

# Teto folgado, bem abaixo do limite de um inteiro de 32 bits.
MAX_QUANTITY = 1_000_000_000

CategoryName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=60)]
Sku = Annotated[
    str, StringConstraints(strip_whitespace=True, to_upper=True, min_length=1, max_length=40)
]
ProductName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]
Price = Annotated[
    Decimal,
    Field(ge=0, max_digits=12, decimal_places=2),
    AfterValidator(lambda value: value.quantize(Decimal("0.01"))),
]
MinStock = Annotated[int, Field(ge=0, le=MAX_QUANTITY)]


class CategoryIn(StrictInput):
    name: CategoryName


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str


class ProductCreateIn(StrictInput):
    sku: Sku
    name: ProductName
    description: Description = ""
    category_id: uuid.UUID | None = None
    cost_price: Price = Decimal("0.00")
    min_stock: MinStock = 0


class ProductUpdateIn(StrictPatch):
    nullable: ClassVar[frozenset[str]] = frozenset({"category_id"})

    sku: Sku | None = None
    name: ProductName | None = None
    description: Description | None = None
    category_id: uuid.UUID | None = None
    cost_price: Price | None = None
    min_stock: MinStock | None = None


class ProductOut(BaseModel):
    id: uuid.UUID
    sku: str
    name: str
    description: str
    category_id: uuid.UUID | None
    category_name: str | None
    cost_price: Decimal
    min_stock: int
    current_stock: int
    is_active: bool
