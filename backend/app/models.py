"""Importa todos os modelos, para o Alembic enxergar o esquema completo."""

from app.modules.audit.models import AuditLog
from app.modules.auth.models import AuthSession, AuthThrottle
from app.modules.catalog.models import Category, Product
from app.modules.inventory.models import StockMovement
from app.modules.users.models import Company, User

__all__ = [
    "AuditLog",
    "AuthSession",
    "AuthThrottle",
    "Category",
    "Company",
    "Product",
    "StockMovement",
    "User",
]
