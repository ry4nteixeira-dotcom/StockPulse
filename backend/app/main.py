from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine

from app.core.config import Settings
from app.core.errors import register_error_handlers
from app.core.logging import configure_logging
from app.core.middleware import (
    BodyLimitMiddleware,
    ProxyMiddleware,
    RequestContextMiddleware,
    TrustedOriginMiddleware,
)
from app.modules.audit.router import router as audit_router
from app.modules.auth.router import router as auth_router
from app.modules.catalog.router import categories_router, products_router
from app.modules.inventory.router import router as movements_router
from app.modules.reports.router import router as reports_router
from app.modules.users.router import router as users_router
from app.public import router as public_router

health_router = APIRouter(tags=["health"])


@health_router.get("/health", summary="Situação da API (público)")
def health() -> dict[str, str]:
    # Não consulta o banco, para não acordar o PostgreSQL a cada verificação.
    return {"status": "ok"}


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()  # valores vêm do ambiente
    configure_logging()

    engine = create_engine(
        settings.database_url.get_secret_value(),
        pool_pre_ping=True,
        # Os valores das consultas não vão para mensagens de erro nem para o log.
        hide_parameters=True,
    )

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        yield
        engine.dispose()

    app = FastAPI(
        lifespan=lifespan,
        title="StockPulse API",
        version="0.1.0",
        docs_url="/api/docs",
        redoc_url=None,
        openapi_url="/api/openapi.json",
    )
    app.state.settings = settings
    app.state.engine = engine
    register_error_handlers(app)
    # O último middleware adicionado é o mais externo: o CORS envolve também o 500.
    app.add_middleware(BodyLimitMiddleware)
    app.add_middleware(
        TrustedOriginMiddleware,
        trusted_origins=settings.trusted_origins + settings.allowed_origins,
    )
    if settings.proxy_secret:
        app.add_middleware(
            ProxyMiddleware,
            secret=settings.proxy_secret.get_secret_value(),
            # O provedor verifica a saúde sem passar pelo proxy.
            open_paths=frozenset({"/api/v1/health"}),
        )
    app.add_middleware(RequestContextMiddleware)
    if settings.allowed_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.allowed_origins,
            allow_credentials=True,
            allow_methods=["GET", "POST", "PATCH", "DELETE"],
            allow_headers=["Content-Type", "Idempotency-Key"],
        )
    app.include_router(health_router, prefix="/api/v1")
    app.include_router(public_router, prefix="/api/v1")
    app.include_router(auth_router, prefix="/api/v1")
    app.include_router(users_router, prefix="/api/v1")
    app.include_router(categories_router, prefix="/api/v1")
    app.include_router(products_router, prefix="/api/v1")
    app.include_router(movements_router, prefix="/api/v1")
    app.include_router(reports_router, prefix="/api/v1")
    app.include_router(audit_router, prefix="/api/v1")
    return app
