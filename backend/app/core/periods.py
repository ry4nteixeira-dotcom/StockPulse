"""Filtro por dia: a pessoa escolhe datas de São Paulo; o banco guarda UTC."""

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from typing import Annotated, Any
from zoneinfo import ZoneInfo

from fastapi import Depends, Query
from sqlalchemy import ColumnElement

from app.core.errors import AppError

BUSINESS_TZ = ZoneInfo("America/Sao_Paulo")
# Limites folgados que evitam estouro ao somar dias e converter o fuso.
_Day = Annotated[date | None, Query(ge=date(2000, 1, 1), le=date(2100, 12, 31))]


def start_of(day: date) -> datetime:
    return datetime.combine(day, time(), BUSINESS_TZ)


@dataclass
class Period:
    first: date | None = None
    last: date | None = None

    def conditions(self, column: Any) -> list[ColumnElement[bool]]:
        """Condições para `column`, incluindo os dois dias das pontas."""
        found: list[ColumnElement[bool]] = []
        if self.first:
            found.append(column >= start_of(self.first))
        if self.last:
            found.append(column < start_of(self.last + timedelta(days=1)))
        return found


def _period(date_from: _Day = None, date_to: _Day = None) -> Period:
    if date_from and date_to and date_from > date_to:
        raise AppError(422, "invalid_period", "A data inicial é depois da data final.")
    return Period(date_from, date_to)


PeriodFilter = Annotated[Period, Depends(_period)]
