import uuid
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field, StringConstraints


class StrictInput(BaseModel):
    """Campos desconhecidos são recusados: impede enviar role ou company_id."""

    model_config = ConfigDict(extra="forbid")


Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)]
Email = Annotated[EmailStr, AfterValidator(str.lower)]


class RegisterIn(StrictInput):
    company_name: Name
    name: Name
    email: Email
    password: str = Field(min_length=12, max_length=128)


class LoginIn(StrictInput):
    email: Email
    password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    email: str
    role: str


class CompanyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    is_demo: bool


class MeOut(BaseModel):
    user: UserOut
    company: CompanyOut
