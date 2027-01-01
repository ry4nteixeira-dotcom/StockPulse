import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.core.schemas import Name, NewEmail, NewPassword, StrictInput, StrictPatch

Role = Literal["admin", "operator"]


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    email: str
    role: Role
    must_change_password: bool


class AccountOut(UserOut):
    """Usuário como o administrador o vê na gestão da equipe."""

    is_active: bool
    created_at: datetime


class UserCreateIn(StrictInput):
    name: Name
    email: NewEmail
    password: NewPassword
    role: Role


class UserUpdateIn(StrictPatch):
    name: Name | None = None
    role: Role | None = None
    is_active: bool | None = None


class PasswordResetIn(StrictInput):
    password: NewPassword
