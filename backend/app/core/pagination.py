"""Toda listagem é paginada, com no máximo 100 itens."""

from typing import Annotated, Any

from fastapi import Query
from pydantic import BaseModel
from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session


class Page[T](BaseModel):
    items: list[T]
    total: int
    page: int
    page_size: int


PageNumber = Annotated[int, Query(ge=1, le=100_000)]
PageSize = Annotated[int, Query(ge=1, le=100)]


def count_rows(db: Session, statement: Select[Any]) -> int:
    return db.scalar(select(func.count()).select_from(statement.order_by(None).subquery())) or 0


def page_of[S: Select[Any]](statement: S, page: int, page_size: int) -> S:
    return statement.limit(page_size).offset((page - 1) * page_size)
