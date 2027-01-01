import uuid

from fastapi import APIRouter

from app.core.database import Db
from app.core.pagination import Page, PageNumber, PageSize
from app.core.schemas import SearchText
from app.modules.auth.dependencies import AdminAuth, CurrentAuth
from app.modules.catalog import service
from app.modules.catalog.schemas import (
    CategoryIn,
    CategoryOut,
    ProductCreateIn,
    ProductOut,
    ProductUpdateIn,
)

categories_router = APIRouter(prefix="/categories", tags=["categories"])
products_router = APIRouter(prefix="/products", tags=["products"])


@categories_router.get("", summary="Listar categorias (autenticado)")
def list_categories(
    auth: CurrentAuth, db: Db, page: PageNumber = 1, page_size: PageSize = 100
) -> Page[CategoryOut]:
    categories, total = service.list_categories(db, auth, page, page_size)
    items = [CategoryOut.model_validate(category) for category in categories]
    return Page(items=items, total=total, page=page, page_size=page_size)


@categories_router.post("", status_code=201, summary="Criar categoria (admin)")
def create_category(data: CategoryIn, auth: AdminAuth, db: Db) -> CategoryOut:
    return CategoryOut.model_validate(service.create_category(db, auth, data))


@categories_router.patch("/{category_id}", summary="Renomear categoria (admin)")
def rename_category(
    category_id: uuid.UUID, data: CategoryIn, auth: AdminAuth, db: Db
) -> CategoryOut:
    return CategoryOut.model_validate(service.rename_category(db, auth, category_id, data))


@categories_router.delete("/{category_id}", status_code=204, summary="Excluir categoria (admin)")
def delete_category(category_id: uuid.UUID, auth: AdminAuth, db: Db) -> None:
    service.delete_category(db, auth, category_id)


@products_router.get("", summary="Listar produtos (autenticado)")
def list_products(
    auth: CurrentAuth,
    db: Db,
    search: SearchText = "",
    category_id: uuid.UUID | None = None,
    status: service.StatusFilter = "active",
    page: PageNumber = 1,
    page_size: PageSize = 20,
) -> Page[ProductOut]:
    items, total = service.list_products(
        db,
        auth,
        search=search.strip(),
        category_id=category_id,
        status=status,
        page=page,
        page_size=page_size,
    )
    return Page(items=items, total=total, page=page, page_size=page_size)


@products_router.post("", status_code=201, summary="Criar produto (admin)")
def create_product(data: ProductCreateIn, auth: AdminAuth, db: Db) -> ProductOut:
    return service.create_product(db, auth, data)


@products_router.get("/{product_id}", summary="Ver produto (autenticado)")
def get_product(product_id: uuid.UUID, auth: CurrentAuth, db: Db) -> ProductOut:
    return service.get_product(db, auth, product_id)


@products_router.patch("/{product_id}", summary="Alterar produto (admin)")
def update_product(
    product_id: uuid.UUID, data: ProductUpdateIn, auth: AdminAuth, db: Db
) -> ProductOut:
    return service.update_product(db, auth, product_id, data)


@products_router.post("/{product_id}/deactivate", summary="Desativar produto (admin)")
def deactivate_product(product_id: uuid.UUID, auth: AdminAuth, db: Db) -> ProductOut:
    return service.set_product_active(db, auth, product_id, active=False)


@products_router.post("/{product_id}/activate", summary="Reativar produto (admin)")
def activate_product(product_id: uuid.UUID, auth: AdminAuth, db: Db) -> ProductOut:
    return service.set_product_active(db, auth, product_id, active=True)
