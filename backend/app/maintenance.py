"""Tarefas de manutenção, executadas fora da API e com o papel dono do banco.

A API não apaga auditoria nem histórico; só estas rotinas, para a demonstração e para
cumprir o prazo de retenção das empresas de teste.
"""

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.modules.audit import service as audit
from app.modules.audit.models import AuditLog
from app.modules.auth.models import AuthSession, AuthThrottle
from app.modules.auth.service import IDLE_TIMEOUT
from app.modules.catalog.models import Category, Product
from app.modules.inventory.models import StockMovement
from app.modules.users.models import ADMIN, OPERATOR, Company, User


@dataclass(frozen=True)
class DemoAccount:
    role: str
    name: str
    email: str


# Públicas de propósito: aparecem na tela de login da demonstração.
DEMO_PASSWORD = "demonstracao-publica"  # noqa: S105
DEMO_ACCOUNTS = (
    DemoAccount(ADMIN, "Ana Souza", "admin@demo.example.com"),
    DemoAccount(OPERATOR, "Bruno Lima", "operador@demo.example.com"),
)

# SKU, nome, categoria, custo, mínimo e movimentações (dias atrás, quantidade, motivo).
# Quantidade positiva é entrada; negativa, saída.
_PRODUCTS: tuple[tuple[str, str, str, str, int, tuple[tuple[int, int, str], ...]], ...] = (
    (
        "PAR-M8",
        "Parafuso sextavado M8",
        "Ferragens",
        "0.35",
        100,
        ((28, 400, "Compra do mês"), (12, -90, "Pedido de obra"), (3, -70, "Venda no balcão")),
    ),
    (
        "BUC-8",
        "Bucha de nylon 8 mm",
        "Ferragens",
        "0.12",
        200,
        ((27, 500, "Compra do mês"), (9, -250, "Pedido de obra"), (2, -110, "Venda no balcão")),
    ),
    (
        "DOB-3",
        "Dobradiça 3 polegadas",
        "Ferragens",
        "4.20",
        20,
        ((25, 40, "Reposição"), (7, -12, "Venda no balcão")),
    ),
    (
        "FIT-20",
        "Fita isolante 20 m",
        "Elétrica",
        "4.90",
        20,
        ((20, 36, "Compra semanal"), (6, -18, "Venda no balcão"), (1, -12, "Pedido balcão")),
    ),
    (
        "CAB-25",
        "Cabo flexível 2,5 mm², 100 m",
        "Elétrica",
        "189.90",
        5,
        ((22, 12, "Compra do mês"), (10, -4, "Pedido de obra"), (4, -2, "Pedido de obra")),
    ),
    (
        "TOM-10",
        "Tomada 2P+T 10 A",
        "Elétrica",
        "8.50",
        30,
        ((18, 60, "Reposição"), (5, -22, "Venda no balcão")),
    ),
    (
        "LUV-G",
        "Luva nitrílica G",
        "Proteção",
        "12.00",
        10,
        ((24, 30, "Compra do mês"), (8, -18, "Uso da equipe"), (2, -12, "Pedido de obra")),
    ),
    (
        "OCU-1",
        "Óculos de proteção",
        "Proteção",
        "9.80",
        8,
        ((21, 25, "Reposição"), (6, -5, "Venda no balcão")),
    ),
)


def reset_demo(db: Session, now: datetime | None = None) -> None:
    """Apaga a empresa de demonstração, se houver, e a recria com dados conhecidos."""
    now = now or datetime.now(UTC)
    for company_id in db.scalars(select(Company.id).where(Company.is_demo)).all():
        _delete_company(db, company_id)

    start = now - timedelta(days=30)
    company = Company(name="Loja Exemplo (demonstração)", is_demo=True, created_at=start)
    db.add(company)
    db.flush()
    password_hash = hash_password(DEMO_PASSWORD)
    users = [
        User(
            company_id=company.id,
            name=account.name,
            email=account.email,
            password_hash=password_hash,
            role=account.role,
        )
        for account in DEMO_ACCOUNTS
    ]
    db.add_all(users)
    db.flush()
    admin, operator = users
    categories = {
        name: Category(company_id=company.id, name=name)
        for name in sorted({item[2] for item in _PRODUCTS})
    }
    db.add_all(categories.values())
    db.flush()

    for sku, name, category, cost, minimum, movements in _PRODUCTS:
        product = Product(
            company_id=company.id,
            category_id=categories[category].id,
            sku=sku,
            name=name,
            cost_price=Decimal(cost),
            min_stock=minimum,
            created_at=start,
            updated_at=start,
        )
        db.add(product)
        db.flush()
        _log(
            db,
            admin,
            "product.created",
            "product",
            product.id,
            start,
            audit.snapshot("product", product),
        )
        stock = 0
        for days_ago, quantity, reason in movements:
            when = now - timedelta(days=days_ago)
            # Entradas são recebidas pelo admin; saídas, pelo operador.
            author = admin if quantity > 0 else operator
            movement = StockMovement(
                company_id=company.id,
                product_id=product.id,
                user_id=author.id,
                type="in" if quantity > 0 else "out",
                quantity_delta=quantity,
                stock_before=stock,
                stock_after=stock + quantity,
                reason=reason,
                created_at=when,
            )
            stock += quantity
            db.add(movement)
            db.flush()
            action = "stock.in" if quantity > 0 else "stock.out"
            _log(
                db,
                author,
                action,
                "movement",
                movement.id,
                when,
                audit.snapshot("movement", movement),
            )
        product.current_stock = stock
    db.flush()


def purge_expired(db: Session, *, days: int) -> int:
    """Apaga empresas de teste mais antigas que `days` e sobras de sessão e contagem."""
    if days < 1:
        raise ValueError("days must be at least 1")
    now = datetime.now(UTC)
    old = db.scalars(
        select(Company.id).where(~Company.is_demo, Company.created_at < now - timedelta(days=days))
    ).all()
    for company_id in old:
        _delete_company(db, company_id)
    db.execute(
        delete(AuthSession).where(
            or_(AuthSession.expires_at <= now, AuthSession.last_seen_at <= now - IDLE_TIMEOUT)
        )
    )
    db.execute(delete(AuthThrottle).where(AuthThrottle.window_start < now - timedelta(days=1)))
    return len(old)


def reset_password(db: Session, email: str, password: str) -> None:
    """Para um administrador que perdeu a senha: não há recuperação por e-mail."""
    if not 12 <= len(password) <= 128:
        raise ValueError("A senha precisa ter de 12 a 128 caracteres.")
    user = db.scalar(select(User).where(func.lower(User.email) == email.lower()))
    if user is None:
        raise ValueError("Não há usuário com esse e-mail.")
    user.password_hash = hash_password(password)
    user.must_change_password = True
    db.execute(delete(AuthSession).where(AuthSession.user_id == user.id))
    audit.record(
        db,
        company_id=user.company_id,
        actor_user_id=None,
        action="user.password_reset",
        entity_type="user",
        entity_id=user.id,
    )
    db.flush()


def _log(
    db: Session,
    actor: User,
    action: str,
    entity_type: str,
    entity_id: uuid.UUID,
    when: datetime,
    after: dict[str, object],
) -> None:
    audit.record(
        db,
        company_id=actor.company_id,
        actor_user_id=actor.id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        after=after,
        created_at=when,
    )


def _delete_company(db: Session, company_id: uuid.UUID) -> None:
    users = select(User.id).where(User.company_id == company_id)
    db.execute(delete(AuthSession).where(AuthSession.user_id.in_(users)))
    # Ordem das chaves estrangeiras: quem aponta sai primeiro.
    for model in (StockMovement, AuditLog, Product, Category, User):
        db.execute(delete(model).where(model.company_id == company_id))
    db.execute(delete(Company).where(Company.id == company_id))
