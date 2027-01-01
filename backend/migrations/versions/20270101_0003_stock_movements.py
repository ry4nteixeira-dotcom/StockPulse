"""stock_movements"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Histórico imutável: a API não tem UPDATE nem DELETE.
_GRANTS = {"stock_movements": "SELECT, INSERT"}


def upgrade() -> None:
    op.create_table(
        "stock_movements",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("company_id", sa.Uuid(), nullable=False),
        sa.Column("product_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("type", sa.String(length=20), nullable=False),
        sa.Column("quantity_delta", sa.Integer(), nullable=False),
        sa.Column("stock_before", sa.Integer(), nullable=False),
        sa.Column("stock_after", sa.Integer(), nullable=False),
        sa.Column("reason", sa.String(length=300), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("clock_timestamp()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "(type = 'in' AND quantity_delta > 0) OR (type = 'out' AND quantity_delta < 0)"
            " OR (type = 'adjustment' AND quantity_delta <> 0)",
            name=op.f("ck_stock_movements_type_sign"),
        ),
        sa.CheckConstraint(
            "stock_after = stock_before + quantity_delta", name=op.f("ck_stock_movements_balance")
        ),
        sa.CheckConstraint(
            "stock_before >= 0 AND stock_after >= 0", name=op.f("ck_stock_movements_non_negative")
        ),
        sa.ForeignKeyConstraint(
            ["company_id", "product_id"],
            ["products.company_id", "products.id"],
            name=op.f("fk_stock_movements_company_id_products"),
        ),
        sa.ForeignKeyConstraint(
            ["company_id", "user_id"],
            ["users.company_id", "users.id"],
            name=op.f("fk_stock_movements_company_id_users"),
        ),
        sa.ForeignKeyConstraint(
            ["company_id"], ["companies.id"], name=op.f("fk_stock_movements_company_id_companies")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_stock_movements")),
    )
    op.create_index(
        "ix_stock_movements_company_id_created_at",
        "stock_movements",
        ["company_id", "created_at"],
        unique=False,
    )
    op.create_index(
        "ix_stock_movements_company_id_product_id_created_at",
        "stock_movements",
        ["company_id", "product_id", "created_at"],
        unique=False,
    )
    for table, privileges in _GRANTS.items():
        op.execute(f"GRANT {privileges} ON {table} TO stockpulse_app")


def downgrade() -> None:
    op.drop_index(
        "ix_stock_movements_company_id_product_id_created_at", table_name="stock_movements"
    )
    op.drop_index("ix_stock_movements_company_id_created_at", table_name="stock_movements")
    op.drop_table("stock_movements")
