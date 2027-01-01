import logging

import pytest
from sqlalchemy import Engine

from tests.auth_helpers import PASSWORD, browser, execute, register
from tests.conftest import MakeApp


def test_a_database_failure_logs_no_user_data(
    db: Engine, make_app: MakeApp, caplog: pytest.LogCaptureFixture
) -> None:
    execute(
        db,
        "CREATE FUNCTION test_log_fail() RETURNS trigger LANGUAGE plpgsql"
        " AS $$ BEGIN RAISE EXCEPTION 'forced failure'; END $$",
    )
    execute(
        db,
        "CREATE TRIGGER test_log_fail AFTER INSERT ON users"
        " FOR EACH ROW EXECUTE FUNCTION test_log_fail()",
    )
    try:
        client = browser(make_app())
        with caplog.at_level(logging.DEBUG, logger="stockpulse"):
            assert register(client).status_code == 500
    finally:
        execute(db, "DROP TRIGGER test_log_fail ON users")
        execute(db, "DROP FUNCTION test_log_fail()")

    assert "forced failure" in caplog.text  # o erro continua registrado
    for secret in (PASSWORD, "$argon2", "ana@example.com", "Ana Souza"):
        assert secret not in caplog.text
