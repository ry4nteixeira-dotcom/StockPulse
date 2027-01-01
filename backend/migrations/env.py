import os

from alembic import context
from sqlalchemy import create_engine, pool

from app.core.database import Base
from app.models import AuditLog  # noqa: F401 - registra todos os modelos

# Migrações usam o papel dono do esquema, nunca o papel da API.
url = os.environ["MIGRATION_DATABASE_URL"]


def run_migrations() -> None:
    engine = create_engine(url, poolclass=pool.NullPool)
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=Base.metadata, compare_type=True)
        with context.begin_transaction():
            context.run_migrations()


run_migrations()
