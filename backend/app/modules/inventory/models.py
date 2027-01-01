import uuid
from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class StockMovement(Base):
    """Histórico imutável: a API só insere e lê."""

    __tablename__ = "stock_movements"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    company_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("companies.id"))
    product_id: Mapped[uuid.UUID]
    user_id: Mapped[uuid.UUID]
    type: Mapped[str] = mapped_column(String(20))
    quantity_delta: Mapped[int]
    stock_before: Mapped[int]
    stock_after: Mapped[int]
    reason: Mapped[str] = mapped_column(String(300))
    # Identifica o pedido: a repetição devolve esta movimentação em vez de criar outra.
    idempotency_key: Mapped[uuid.UUID | None]
    # Hora da gravação, não do início da transação: assim o histórico segue a ordem
    # em que o bloqueio do produto foi obtido.
    created_at: Mapped[datetime] = mapped_column(server_default=func.clock_timestamp())

    __table_args__ = (
        UniqueConstraint(
            "company_id",
            "idempotency_key",
            name="uq_stock_movements_company_id_idempotency_key",
        ),
        ForeignKeyConstraint(["company_id", "product_id"], ["products.company_id", "products.id"]),
        ForeignKeyConstraint(["company_id", "user_id"], ["users.company_id", "users.id"]),
        CheckConstraint("stock_after = stock_before + quantity_delta", name="balance"),
        CheckConstraint("stock_before >= 0 AND stock_after >= 0", name="non_negative"),
        CheckConstraint(
            "(type = 'in' AND quantity_delta > 0) OR (type = 'out' AND quantity_delta < 0)"
            " OR (type = 'adjustment' AND quantity_delta <> 0)",
            name="type_sign",
        ),
        Index("ix_stock_movements_company_id_created_at", "company_id", "created_at"),
        Index(
            "ix_stock_movements_company_id_product_id_created_at",
            "company_id",
            "product_id",
            "created_at",
        ),
    )
