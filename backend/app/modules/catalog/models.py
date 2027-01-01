import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Numeric,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    company_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("companies.id"))
    name: Mapped[str] = mapped_column(String(60))

    __table_args__ = (UniqueConstraint("company_id", "id", name="uq_categories_company_id_id"),)


Index(
    "uq_categories_company_id_name_lower",
    Category.company_id,
    func.lower(Category.name),
    unique=True,
)


class Product(Base):
    __tablename__ = "products"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    company_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("companies.id"))
    category_id: Mapped[uuid.UUID | None]
    sku: Mapped[str] = mapped_column(String(40))
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(String(500), default="")
    cost_price: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    min_stock: Mapped[int]
    # Só as movimentações alteram o saldo.
    current_stock: Mapped[int] = mapped_column(default=0)
    is_active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())

    __table_args__ = (
        # Chave composta: o banco recusa categoria de outra empresa.
        ForeignKeyConstraint(
            ["company_id", "category_id"], ["categories.company_id", "categories.id"]
        ),
        UniqueConstraint("company_id", "sku", name="uq_products_company_id_sku"),
        UniqueConstraint("company_id", "id", name="uq_products_company_id_id"),
        CheckConstraint("current_stock >= 0", name="current_stock"),
        CheckConstraint("min_stock >= 0", name="min_stock"),
        CheckConstraint("cost_price >= 0", name="cost_price"),
        Index("ix_products_company_id_name", "company_id", "name"),
    )
