import uuid

from pydantic import BaseModel, ConfigDict, Field

from app.core.schemas import Email, Name, NewEmail, NewPassword, StrictInput
from app.modules.users.schemas import UserOut


class RegisterIn(StrictInput):
    company_name: Name
    name: Name
    email: NewEmail
    password: NewPassword
    # Enviado quando o cadastro usa o Turnstile.
    captcha_token: str | None = Field(default=None, max_length=2048)


class LoginIn(StrictInput):
    email: Email
    password: str = Field(min_length=1, max_length=128)


class ChangePasswordIn(StrictInput):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: NewPassword


class CompanyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    is_demo: bool


class MeOut(BaseModel):
    user: UserOut
    company: CompanyOut
