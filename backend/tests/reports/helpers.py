from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import Engine, text

SAO_PAULO = ZoneInfo("America/Sao_Paulo")


def today() -> date:
    return datetime.now(SAO_PAULO).date()


def at(day: date, hour: int = 12, minute: int = 0) -> datetime:
    """Hora de São Paulo, como o instante UTC que o banco guarda."""
    return datetime.combine(day, time(hour, minute), SAO_PAULO).astimezone(UTC)


def move_in_time(db: Engine, reason: str, instant: datetime) -> None:
    # Só o dono do banco consegue; a API não altera o histórico.
    with db.begin() as conn:
        conn.execute(
            text("UPDATE stock_movements SET created_at = :at WHERE reason = :reason"),
            {"at": instant, "reason": reason},
        )


def days_ago(days: int) -> date:
    return today() - timedelta(days=days)
