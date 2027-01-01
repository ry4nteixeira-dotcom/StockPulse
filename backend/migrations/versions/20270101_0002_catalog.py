"""catalog"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Sem DELETE em products: produto é desativado, nunca apagado.
_GRANTS = {
    "categories": "SELECT, INSERT, UPDATE, DELETE",
    "products": "SELECT, INSERT, UPDATE",
}


def upgrade() -> None:
    op.create_table(
        "categories",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("company_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=60), nullable=False),
        sa.ForeignKeyConstraint(
            ["company_id"], ["companies.id"], name=op.f("fk_categories_company_id_companies")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_categories")),
        sa.UniqueConstraint("company_id", "id", name="uq_categories_company_id_id"),
    )
    op.create_index(
        "uq_categories_company_id_name_lower",
        "categories",
        ["company_id", sa.literal_column("lower(name)")],
        unique=True,
    )
    op.create_table(
        "products",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("company_id", sa.Uuid(), nullable=False),
        sa.Column("category_id", sa.Uuid(), nullable=True),
        sa.Column("sku", sa.String(length=40), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("description", sa.String(length=500), nullable=False),
        sa.Column("cost_price", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("min_stock", sa.Integer(), nullable=False),
        sa.Column("current_stock", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("cost_price >= 0", name=op.f("ck_products_cost_price")),
        sa.CheckConstraint("current_stock >= 0", name=op.f("ck_products_current_stock")),
        sa.CheckConstraint("min_stock >= 0", name=op.f("ck_products_min_stock")),
        sa.ForeignKeyConstraint(
            ["company_id", "category_id"],
            ["categories.company_id", "categories.id"],
            name=op.f("fk_products_company_id_categories"),
        ),
        sa.ForeignKeyConstraint(
            ["company_id"], ["companies.id"], name=op.f("fk_products_company_id_companies")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_products")),
        sa.UniqueConstraint("company_id", "id", name="uq_products_company_id_id"),
        sa.UniqueConstraint("company_id", "sku", name="uq_products_company_id_sku"),
    )
    op.create_index("ix_products_company_id_name", "products", ["company_id", "name"], unique=False)
    for table, privileges in _GRANTS.items():
        op.execute(f"GRANT {privileges} ON {table} TO stockpulse_app")


def downgrade() -> None:
    op.drop_index("ix_products_company_id_name", table_name="products")
    op.drop_table("products")
    op.drop_index("uq_categories_company_id_name_lower", table_name="categories")
    op.drop_table("categories")
