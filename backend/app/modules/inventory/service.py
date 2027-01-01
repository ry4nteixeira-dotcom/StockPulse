"""Movimentações. O saldo só muda aqui, com o produto bloqueado até o fim da transação."""

import uuid
from collections.abc import Callable

from sqlalchemy import Select, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.pagination import count_rows, page_of
from app.core.periods import Period
from app.modules.audit import service as audit
from app.modules.auth.service import AuthContext
from app.modules.catalog.models import Product
from app.modules.catalog.schemas import MAX_QUANTITY
from app.modules.catalog.service import lock_product
from app.modules.inventory.models import StockMovement
from app.modules.inventory.schemas import AdjustmentIn, MovementIn, MovementOut, MovementType
from app.modules.users.models import User

_AUDIT_ACTIONS = {"in": "stock.in", "out": "stock.out", "adjustment": "stock.adjusted"}


def register_entry(
    db: Session, auth: AuthContext, data: MovementIn, key: uuid.UUID | None = None
) -> MovementOut:
    return _move(
        db,
        auth,
        data,
        "in",
        lambda stock: data.quantity,
        key,
        lambda done: done.quantity_delta == data.quantity,
    )


def register_exit(
    db: Session, auth: AuthContext, data: MovementIn, key: uuid.UUID | None = None
) -> MovementOut:
    def delta(stock: int) -> int:
        if data.quantity > stock:
            raise AppError(409, "insufficient_stock", f"Saldo insuficiente: há {stock} em estoque.")
        return -data.quantity

    return _move(
        db,
        auth,
        data,
        "out",
        delta,
        key,
        lambda done: done.quantity_delta == -data.quantity,
    )


def register_adjustment(
    db: Session, auth: AuthContext, data: AdjustmentIn, key: uuid.UUID | None = None
) -> MovementOut:
    def delta(stock: int) -> int:
        if stock != data.expected_stock:
            raise AppError(
                409,
                "stock_changed",
                f"O saldo mudou para {stock}. Confira a contagem e envie de novo.",
            )
        if data.counted_quantity == stock:
            raise AppError(
                409, "no_difference", "A contagem é igual ao saldo: não há o que ajustar."
            )
        return data.counted_quantity - stock

    return _move(
        db,
        auth,
        data,
        "adjustment",
        delta,
        key,
        lambda done: done.stock_after == data.counted_quantity,
    )


def list_movements(
    db: Session,
    auth: AuthContext,
    *,
    product_id: uuid.UUID | None,
    movement_type: MovementType | None,
    period: Period,
    page: int,
    page_size: int,
) -> tuple[list[MovementOut], int]:
    statement = _movements(auth).where(*period.conditions(StockMovement.created_at))
    if product_id:
        statement = statement.where(StockMovement.product_id == product_id)
    if movement_type:
        statement = statement.where(StockMovement.type == movement_type)
    statement = statement.order_by(StockMovement.created_at.desc(), StockMovement.id.desc())
    rows = db.execute(page_of(statement, page, page_size))
    return [_out(*row) for row in rows], count_rows(db, statement)


def _key_reused() -> AppError:
    return AppError(409, "idempotency_key_reused", "Este envio já foi usado em outra movimentação.")


def _move(
    db: Session,
    auth: AuthContext,
    data: MovementIn | AdjustmentIn,
    movement_type: MovementType,
    delta_for: Callable[[int], int],
    key: uuid.UUID | None,
    same_quantity: Callable[[StockMovement], bool],
) -> MovementOut:
    # O bloqueio vem antes da busca pela chave: uma cópia simultânea espera a primeira.
    product = lock_product(db, auth, data.product_id)
    if key:
        found = db.execute(
            _movements(auth).where(StockMovement.idempotency_key == key)
        ).one_or_none()
        if found:
            done = found[0]
            same = (done.product_id, done.type, done.user_id, done.reason) == (
                product.id,
                movement_type,
                auth.user.id,
                data.reason,
            )
            if not (same and same_quantity(done)):
                raise _key_reused()
            return _out(*found)
    if not product.is_active:
        raise AppError(409, "product_inactive", "Este produto está desativado.")
    before = product.current_stock
    delta = delta_for(before)
    after = before + delta
    if after > MAX_QUANTITY:
        raise AppError(409, "stock_limit", "O saldo passaria do limite permitido.")

    product.current_stock = after
    movement = StockMovement(
        company_id=auth.company.id,
        product_id=product.id,
        user_id=auth.user.id,
        type=movement_type,
        quantity_delta=delta,
        stock_before=before,
        stock_after=after,
        reason=data.reason,
        idempotency_key=key,
    )
    db.add(movement)
    try:
        db.flush()
    except IntegrityError as error:
        # A mesma chave usada ao mesmo tempo em outro produto.
        if "uq_stock_movements_company_id_idempotency_key" not in str(error.orig):
            raise
        raise _key_reused() from error
    audit.record(
        db,
        company_id=auth.company.id,
        actor_user_id=auth.user.id,
        action=_AUDIT_ACTIONS[movement_type],
        entity_type="movement",
        entity_id=movement.id,
        after=audit.snapshot("movement", movement),
    )
    return _out(movement, product.name, product.sku, auth.user.name)


def _movements(auth: AuthContext) -> Select[StockMovement, str, str, str]:
    return (
        select(StockMovement, Product.name, Product.sku, User.name)
        .join(Product, Product.id == StockMovement.product_id)
        .join(User, User.id == StockMovement.user_id)
        .where(StockMovement.company_id == auth.company.id)
    )


def _out(movement: StockMovement, product_name: str, sku: str, user_name: str) -> MovementOut:
    computed = {"product_name", "product_sku", "user_name"}
    fields = {
        name: getattr(movement, name) for name in MovementOut.model_fields if name not in computed
    }
    return MovementOut(**fields, product_name=product_name, product_sku=sku, user_name=user_name)
