import pytest
from alembic import command
from sqlalchemy import Engine, text
from sqlalchemy.exc import ProgrammingError

from tests.conftest import alembic_config


@pytest.mark.parametrize(
    "statement", ["UPDATE audit_logs SET action = 'x'", "DELETE FROM audit_logs"]
)
def test_api_role_cannot_change_audit_records(
    db: Engine, app_engine: Engine, statement: str
) -> None:
    with pytest.raises(ProgrammingError, match="permission denied"), app_engine.begin() as conn:
        conn.execute(text(statement))


def test_models_match_the_migrations(db: Engine) -> None:
    command.check(alembic_config())
