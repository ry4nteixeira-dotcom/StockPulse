"""Base das entradas da API e tipos compartilhados."""

from typing import Annotated, ClassVar, Self

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)


class StrictInput(BaseModel):
    """Campos desconhecidos são recusados: impede enviar role ou company_id."""

    model_config = ConfigDict(extra="forbid")

    @field_validator("*", mode="before")
    @classmethod
    def reject_nul(cls, value: object) -> object:
        # O PostgreSQL não aceita o caractere nulo em texto; sem isto, vira erro 500.
        if isinstance(value, str) and "\x00" in value:
            raise ValueError("invalid character")
        return value


class StrictPatch(StrictInput):
    """Alteração parcial: o campo omitido fica como está; `null` só onde faz sentido."""

    nullable: ClassVar[frozenset[str]] = frozenset()

    @model_validator(mode="after")
    def reject_null(self) -> Self:
        for field in self.model_fields_set - self.nullable:
            if getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")
        return self


Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)]
Email = Annotated[EmailStr, AfterValidator(str.lower)]

# Endereços das contas de demonstração: ninguém mais pode cadastrá-los.
DEMO_DOMAIN = "demo.example.com"


def _not_reserved(email: str) -> str:
    if email.endswith(f"@{DEMO_DOMAIN}"):
        raise ValueError("reserved address")
    return email


NewEmail = Annotated[Email, AfterValidator(_not_reserved)]
NewPassword = Annotated[str, Field(min_length=12, max_length=128)]


def _without_nul(value: str) -> str:
    if "\x00" in value:
        raise ValueError("invalid character")
    return value


# Parâmetros de busca não passam por StrictInput, mas vão para o banco do mesmo jeito.
SearchText = Annotated[str, Field(max_length=100), AfterValidator(_without_nul)]
