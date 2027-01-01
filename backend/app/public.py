"""O que a tela de login precisa saber antes de alguém entrar."""

from fastapi import APIRouter, Request
from pydantic import BaseModel

from app.maintenance import DEMO_ACCOUNTS, DEMO_PASSWORD

router = APIRouter(tags=["public"])


class DemoAccountOut(BaseModel):
    role: str
    email: str
    password: str


class PublicConfigOut(BaseModel):
    registration_enabled: bool
    turnstile_site_key: str | None
    retention_days: int | None
    demo: list[DemoAccountOut]


@router.get("/public-config", summary="Opções da instalação (público)")
def public_config(request: Request) -> PublicConfigOut:
    settings = request.app.state.settings
    accounts = DEMO_ACCOUNTS if settings.demo_enabled else ()
    return PublicConfigOut(
        registration_enabled=settings.registration_enabled,
        turnstile_site_key=settings.turnstile_site_key,
        retention_days=settings.retention_days,
        demo=[
            DemoAccountOut(role=account.role, email=account.email, password=DEMO_PASSWORD)
            for account in accounts
        ],
    )
