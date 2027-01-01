import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel


class AuditOut(BaseModel):
    id: uuid.UUID
    created_at: datetime
    action: str
    entity_type: str
    entity_id: uuid.UUID
    actor_name: str | None
    before: dict[str, Any] | None
    after: dict[str, Any] | None
    request_id: str
