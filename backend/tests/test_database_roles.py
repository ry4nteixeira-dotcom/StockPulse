import pytest
from sqlalchemy import Engine, text
from sqlalchemy.exc import ProgrammingError


def test_api_role_cannot_create_tables(app_engine: Engine) -> None:
    with pytest.raises(ProgrammingError, match="permission denied"), app_engine.begin() as conn:
        conn.execute(text("CREATE TABLE forbidden (id int)"))


def test_api_role_has_no_access_to_new_tables_by_default(
    owner_engine: Engine, app_engine: Engine
) -> None:
    with owner_engine.begin() as conn:
        conn.execute(text("CREATE TABLE role_probe (id int)"))
    try:
        with pytest.raises(ProgrammingError, match="permission denied"), app_engine.connect() as c:
            c.execute(text("SELECT * FROM role_probe"))
    finally:
        with owner_engine.begin() as conn:
            conn.execute(text("DROP TABLE role_probe"))
