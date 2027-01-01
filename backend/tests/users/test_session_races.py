"""Uma alteração de conta ainda não confirmada vale para quem chega no meio dela."""

import time
from concurrent.futures import ThreadPoolExecutor

from sqlalchemy import Engine, text

from app.core.security import hash_password
from tests.auth_helpers import PASSWORD, browser, login, rows
from tests.world import OPERATOR_EMAIL, World

RESET = "password-set-by-admin"


def test_login_during_a_deactivation_does_not_create_a_session(world: World, db: Engine) -> None:
    sessions = len(rows(db, "SELECT id FROM sessions"))

    with ThreadPoolExecutor(1) as pool, db.connect() as admin:
        admin.execute(
            text("UPDATE users SET is_active = false WHERE email = :email"),
            {"email": OPERATOR_EMAIL},
        )
        pending = pool.submit(login, browser(world.app), OPERATOR_EMAIL)
        time.sleep(0.5)
        admin.commit()

        assert pending.result().status_code == 401
    assert len(rows(db, "SELECT id FROM sessions")) == sessions


def test_password_change_cannot_overwrite_a_reset_in_progress(world: World, db: Engine) -> None:
    with ThreadPoolExecutor(1) as pool, db.connect() as admin:
        admin.execute(
            text("UPDATE users SET password_hash = :hash WHERE email = :email"),
            {"hash": hash_password(RESET), "email": OPERATOR_EMAIL},
        )
        pending = pool.submit(
            world.operator.post,
            "/api/v1/auth/change-password",
            json={"current_password": PASSWORD, "new_password": "chosen-by-the-intruder"},
        )
        time.sleep(0.5)
        admin.commit()

        assert pending.result().status_code == 422
    assert login(browser(world.app), OPERATOR_EMAIL, RESET).status_code == 200
