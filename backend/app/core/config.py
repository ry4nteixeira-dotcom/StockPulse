from typing import Literal, Self

from pydantic import SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url


class Settings(BaseSettings):
    """Configuração da API, lida de variáveis de ambiente."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore", hide_input_in_errors=True)

    environment: Literal["development", "test", "production"] = "production"
    database_url: SecretStr
    # JSON no ambiente, ex.: ALLOWED_ORIGINS='["http://localhost:5173"]'
    allowed_origins: list[str] = []
    # Origens do frontend aceitas em requisições que alteram dados (proteção CSRF).
    trusted_origins: list[str] = []

    registration_enabled: bool = True
    max_companies_per_day: int = 20
    # Limites por janela: login em 15 minutos, cadastro em 1 hora.
    login_attempts_per_account: int = 5
    login_attempts_per_ip: int = 30
    register_attempts_per_ip: int = 3

    @property
    def secure_cookies(self) -> bool:
        return self.environment != "development"

    @field_validator("allowed_origins", "trusted_origins")
    @classmethod
    def reject_wildcard(cls, origins: list[str]) -> list[str]:
        if any("*" in origin for origin in origins):
            raise ValueError("wildcard origins are not allowed")
        return origins

    @model_validator(mode="after")
    def reject_public_passwords_in_production(self) -> Self:
        # As senhas de desenvolvimento e da CI estão no repositório público.
        password = make_url(self.database_url.get_secret_value()).password or ""
        if self.environment == "production" and str(password).startswith(("dev-", "ci-")):
            raise ValueError("development password is not allowed in production")
        if self.environment == "production" and not self.trusted_origins:
            raise ValueError("TRUSTED_ORIGINS is required in production")
        return self
