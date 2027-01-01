"""movement idempotency key"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0005"
down_revision: str | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("stock_movements", sa.Column("idempotency_key", sa.Uuid(), nullable=True))
    # Linhas sem chave não contam: no PostgreSQL, NULL nunca repete NULL.
    op.create_unique_constraint(
        "uq_stock_movements_company_id_idempotency_key",
        "stock_movements",
        ["company_id", "idempotency_key"],
    )


def downgrade() -> None:
    op.drop_constraint("uq_stock_movements_company_id_idempotency_key", "stock_movements")
    op.drop_column("stock_movements", "idempotency_key")
