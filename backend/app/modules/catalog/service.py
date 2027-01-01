"""Categorias e produtos. Toda consulta é limitada à empresa de quem está autenticado."""

import uuid
from typing import Any, Literal

from sqlalchemy import Select, exists, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError, not_found
from app.core.pagination import count_rows, page_of
from app.modules.audit import service as audit
from app.modules.auth.service import AuthContext
from app.modules.catalog.models import Category, Product
from app.modules.catalog.schemas import CategoryIn, ProductCreateIn, ProductOut, ProductUpdateIn

StatusFilter = Literal["active", "inactive", "all"]


def list_categories(
    db: Session, auth: AuthContext, page: int, page_size: int
) -> tuple[list[Category], int]:
    statement = (
        select(Category)
        .where(Category.company_id == auth.company.id)
        .order_by(func.lower(Category.name), Category.id)
    )
    return list(db.scalars(page_of(statement, page, page_size))), count_rows(db, statement)


def create_category(db: Session, auth: AuthContext, data: CategoryIn) -> Category:
    category = Category(company_id=auth.company.id, name=data.name)
    db.add(category)
    _flush(db)
    _record(db, auth, "category.created", category, after=audit.snapshot("category", category))
    return category


def rename_category(
    db: Session, auth: AuthContext, category_id: uuid.UUID, data: CategoryIn
) -> Category:
    category = _get_category(db, auth, category_id, lock=True)
    if category.name == data.name:
        return category
    before = audit.snapshot("category", category)
    category.name = data.name
    _flush(db)
    _record(
        db,
        auth,
        "category.updated",
        category,
        before=before,
        after=audit.snapshot("category", category),
    )
    return category


def delete_category(db: Session, auth: AuthContext, category_id: uuid.UUID) -> None:
    category = _get_category(db, auth, category_id, lock=True)
    in_use = AppError(409, "category_in_use", "Há produtos nesta categoria.")
    if db.scalar(select(exists().where(Product.category_id == category.id))):
        raise in_use
    before = audit.snapshot("category", category)
    db.delete(category)
    try:
        db.flush()
    except IntegrityError as error:
        # Um produto entrou na categoria entre a conferência e a exclusão.
        raise in_use from error
    _record(db, auth, "category.deleted", category, before=before)


def list_products(
    db: Session,
    auth: AuthContext,
    *,
    search: str,
    category_id: uuid.UUID | None,
    status: StatusFilter,
    page: int,
    page_size: int,
) -> tuple[list[ProductOut], int]:
    statement = product_query(auth)
    if search:
        statement = statement.where(
            or_(
                Product.name.icontains(search, autoescape=True),
                Product.sku.icontains(search, autoescape=True),
            )
        )
    if category_id:
        statement = statement.where(Product.category_id == category_id)
    if status != "all":
        statement = statement.where(Product.is_active == (status == "active"))
    statement = statement.order_by(func.lower(Product.name), Product.id)
    rows = db.execute(page_of(statement, page, page_size))
    items = [product_out(product, category_name) for product, category_name in rows]
    return items, count_rows(db, statement)


def get_product(db: Session, auth: AuthContext, product_id: uuid.UUID) -> ProductOut:
    row = db.execute(product_query(auth).where(Product.id == product_id)).one_or_none()
    if row is None:
        raise not_found()
    product, category_name = row
    return product_out(product, category_name)


def create_product(db: Session, auth: AuthContext, data: ProductCreateIn) -> ProductOut:
    if data.category_id:
        _require_category(db, auth, data.category_id)
    product = Product(company_id=auth.company.id, **data.model_dump())
    db.add(product)
    _flush(db)
    _record(db, auth, "product.created", product, after=audit.snapshot("product", product))
    return get_product(db, auth, product.id)


def update_product(
    db: Session, auth: AuthContext, product_id: uuid.UUID, data: ProductUpdateIn
) -> ProductOut:
    product = lock_product(db, auth, product_id)
    changes = {
        field: value
        for field, value in data.model_dump(exclude_unset=True).items()
        if getattr(product, field) != value
    }
    if changes:
        if changes.get("category_id"):
            _require_category(db, auth, changes["category_id"])
        before = audit.snapshot("product", product)
        for field, value in changes.items():
            setattr(product, field, value)
        _flush(db)
        after = audit.snapshot("product", product)
        _record(
            db,
            auth,
            "product.updated",
            product,
            before={field: before[field] for field in changes},
            after={field: after[field] for field in changes},
        )
    return get_product(db, auth, product.id)


def set_product_active(
    db: Session, auth: AuthContext, product_id: uuid.UUID, active: bool
) -> ProductOut:
    # O bloqueio impede que uma entrada aconteça entre a conferência do saldo e a desativação.
    product = lock_product(db, auth, product_id)
    if product.is_active != active:
        if not active and product.current_stock > 0:
            raise AppError(
                409, "product_has_stock", "Zere o saldo antes de desativar este produto."
            )
        product.is_active = active
        db.flush()
        _record(
            db,
            auth,
            "product.activated" if active else "product.deactivated",
            product,
            before={"is_active": not active},
            after={"is_active": active},
        )
    return get_product(db, auth, product.id)


def lock_product(db: Session, auth: AuthContext, product_id: uuid.UUID) -> Product:
    """Bloqueia a linha até o fim da transação; usado por tudo que altera o produto."""
    product = db.scalar(
        select(Product)
        .where(Product.id == product_id, Product.company_id == auth.company.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if product is None:
        raise not_found()
    return product


def product_query(auth: AuthContext) -> Select[Product, str]:
    return (
        select(Product, Category.name)
        .outerjoin(Category, Category.id == Product.category_id)
        .where(Product.company_id == auth.company.id)
    )


def product_out(product: Product, category_name: str | None) -> ProductOut:
    fields = {
        name: getattr(product, name) for name in ProductOut.model_fields if name != "category_name"
    }
    return ProductOut(**fields, category_name=category_name)


def _get_category(
    db: Session, auth: AuthContext, category_id: uuid.UUID, *, lock: bool = False
) -> Category:
    statement = select(Category).where(
        Category.id == category_id, Category.company_id == auth.company.id
    )
    if lock:
        # Quem altera espera uma exclusão em andamento e então não encontra a categoria.
        statement = statement.with_for_update(key_share=True)
    category = db.scalar(statement)
    if category is None:
        raise not_found()
    return category


def _category_not_found() -> AppError:
    return AppError(404, "category_not_found", "Categoria não encontrada.")


def _require_category(db: Session, auth: AuthContext, category_id: uuid.UUID) -> None:
    try:
        _get_category(db, auth, category_id)
    except AppError as error:
        raise _category_not_found() from error


# Restrições do banco que viram erro de regra, inclusive em corridas.
_CONSTRAINTS = {
    "uq_categories_company_id_name_lower": (
        409,
        "category_taken",
        "Já existe uma categoria com este nome.",
    ),
    "uq_products_company_id_sku": (409, "sku_taken", "Já existe um produto com este SKU."),
    "fk_products_company_id_categories": (404, "category_not_found", "Categoria não encontrada."),
}


def _flush(db: Session) -> None:
    try:
        db.flush()
    except IntegrityError as error:
        for constraint, (status, code, message) in _CONSTRAINTS.items():
            if constraint in str(error.orig):
                raise AppError(status, code, message) from error
        raise


def _record(
    db: Session,
    auth: AuthContext,
    action: str,
    entity: Category | Product,
    before: dict[str, Any] | None = None,
    after: dict[str, Any] | None = None,
) -> None:
    audit.record(
        db,
        company_id=auth.company.id,
        actor_user_id=auth.user.id,
        action=action,
        entity_type="category" if isinstance(entity, Category) else "product",
        entity_id=entity.id,
        before=before,
        after=after,
    )
