from collections.abc import Iterator
from datetime import datetime
from typing import Annotated, ClassVar

from fastapi import Depends, Request
from sqlalchemy import DateTime, MetaData
from sqlalchemy.orm import DeclarativeBase, Session

# Nomes previsíveis para índices e restrições, necessários para migrações.
NAMING_CONVENTION = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    metadata = MetaData(naming_convention=NAMING_CONVENTION)
    type_annotation_map: ClassVar = {datetime: DateTime(timezone=True)}


def get_db(request: Request) -> Iterator[Session]:
    """Uma transação por requisição: confirma no sucesso, desfaz em qualquer erro."""
    with Session(request.app.state.engine, expire_on_commit=False) as session:
        yield session
        session.commit()


# scope="function": o commit acontece antes de a resposta ser enviada.
Db = Annotated[Session, Depends(get_db, scope="function")]
