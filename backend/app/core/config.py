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

    @field_validator("allowed_origins")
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
        return self
