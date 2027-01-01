import logging
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import Engine, delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.context import request_id_var
from app.core.errors import AppError
from app.core.security import hash_password, new_token, sha256, verify_password
from app.modules.audit import service as audit
from app.modules.auth import captcha, throttle
from app.modules.auth.models import AuthSession
from app.modules.auth.schemas import ChangePasswordIn, LoginIn, RegisterIn
from app.modules.users.models import ADMIN, Company, User

logger = logging.getLogger("stockpulse.auth")

SESSION_LIFETIME = timedelta(days=7)
IDLE_TIMEOUT = timedelta(hours=24)
# Evita uma escrita no banco a cada requisição.
_TOUCH_INTERVAL = timedelta(minutes=5)
_LOGIN_WINDOW = timedelta(minutes=15)


@dataclass
class AuthContext:
    """Quem está autenticado. A empresa vem daqui, nunca da requisição."""

    user: User
    company: Company
    session: AuthSession


def _start_session(db: Session, user: User) -> str:
    token = new_token()
    now = datetime.now(UTC)
    db.add(
        AuthSession(
            user_id=user.id,
            token_hash=sha256(token),
            created_at=now,
            last_seen_at=now,
            expires_at=now + SESSION_LIFETIME,
        )
    )
    return token


def end_sessions(db: Session, user_id: uuid.UUID) -> None:
    db.execute(delete(AuthSession).where(AuthSession.user_id == user_id))


def ensure_not_demo(auth: AuthContext) -> None:
    # As contas da demonstração são compartilhadas por quem visita o projeto.
    if auth.company.is_demo:
        raise AppError(
            403, "demo_restricted", "Na empresa de demonstração, usuários e senhas não mudam."
        )


def change_password(
    db: Session,
    engine: Engine,
    settings: Settings,
    auth: AuthContext,
    data: ChangePasswordIn,
) -> str:
    """Troca a senha, encerra todas as sessões e devolve o token de uma nova."""
    ensure_not_demo(auth)
    key = f"password:{auth.user.id}"
    throttle.hit(engine, key, limit=settings.login_attempts_per_account, window=_LOGIN_WINDOW)
    # Relê com bloqueio: uma redefinição feita por um admin neste instante prevalece.
    # Sem autoflush, o usuário é bloqueado antes da sessão, na mesma ordem dos admins.
    with db.no_autoflush:
        user = db.scalar(
            select(User)
            .where(User.id == auth.user.id)
            .with_for_update(key_share=True)
            .execution_options(populate_existing=True)
        )
    if user is None or not verify_password(user.password_hash, data.current_password):
        raise AppError(422, "wrong_password", "A senha atual está incorreta.")
    throttle.clear(db, key)
    # Senão a troca obrigatória não trocaria nada.
    if data.new_password == data.current_password:
        raise AppError(422, "same_password", "A nova senha precisa ser diferente da atual.")
    user.password_hash = hash_password(data.new_password)
    user.must_change_password = False
    end_sessions(db, user.id)
    audit.record(
        db,
        company_id=auth.company.id,
        actor_user_id=auth.user.id,
        action="auth.password_changed",
        entity_type="user",
        entity_id=auth.user.id,
    )
    return _start_session(db, auth.user)


def register(
    db: Session, engine: Engine, settings: Settings, data: RegisterIn, ip: str
) -> tuple[User, Company, str]:
    if not settings.registration_enabled:
        raise AppError(403, "registration_disabled", "O cadastro está desativado no momento.")
    throttle.hit(
        engine,
        f"register:{ip}",
        limit=settings.register_attempts_per_ip,
        window=timedelta(hours=1),
    )
    # Depois do limite, para não repassar tentativas sem fim; antes de usar o banco.
    if settings.turnstile_secret_key:
        captcha.verify(settings.turnstile_secret_key.get_secret_value(), data.captcha_token, ip)
    recent = db.scalar(
        select(func.count())
        .select_from(Company)
        .where(~Company.is_demo, Company.created_at > datetime.now(UTC) - timedelta(days=1))
    )
    if (recent or 0) >= settings.max_companies_per_day:
        raise AppError(429, "daily_limit", "Limite diário de cadastros atingido. Volte amanhã.")

    company = Company(name=data.company_name)
    db.add(company)
    db.flush()
    user = User(
        company_id=company.id,
        name=data.name,
        email=data.email,
        password_hash=hash_password(data.password),
        role=ADMIN,
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError as error:
        if "uq_users_email_lower" not in str(error.orig):
            raise
        raise AppError(409, "email_taken", "Este e-mail já está cadastrado.") from error

    audit.record(
        db,
        company_id=company.id,
        actor_user_id=user.id,
        action="company.registered",
        entity_type="company",
        entity_id=company.id,
        after=audit.snapshot("company", company),
    )
    return user, company, _start_session(db, user)


def login(
    db: Session, engine: Engine, settings: Settings, data: LoginIn, ip: str
) -> tuple[User, Company, str]:
    account_key = f"login:{ip}:{data.email}"
    throttle.hit(engine, f"login:{ip}", limit=settings.login_attempts_per_ip, window=_LOGIN_WINDOW)
    throttle.hit(
        engine, account_key, limit=settings.login_attempts_per_account, window=_LOGIN_WINDOW
    )

    # FOR SHARE: espera uma desativação ou troca de senha em andamento e lê o resultado dela.
    user = db.scalar(
        select(User).where(func.lower(User.email) == data.email).with_for_update(read=True)
    )
    valid = verify_password(user.password_hash if user else None, data.password)
    if user is None or not valid or not user.is_active:
        _register_failure(db, user)
        raise AppError(401, "invalid_credentials", "E-mail ou senha incorretos.")

    company = db.get_one(Company, user.company_id)
    throttle.clear(db, account_key)
    audit.record(
        db,
        company_id=company.id,
        actor_user_id=user.id,
        action="auth.login_succeeded",
        entity_type="user",
        entity_id=user.id,
    )
    return user, company, _start_session(db, user)


def _register_failure(db: Session, user: User | None) -> None:
    if user is None:
        # Sem empresa para auditar; o e-mail digitado não vai para o log.
        logger.warning("login failed for unknown account request_id=%s", request_id_var.get())
        return
    audit.record(
        db,
        company_id=user.company_id,
        actor_user_id=user.id,
        action="auth.login_failed",
        entity_type="user",
        entity_id=user.id,
    )
    # Confirma aqui: o erro que vem a seguir desfaria o registro.
    db.commit()


def authenticate(db: Session, token: str | None) -> AuthContext:
    unauthenticated = AppError(401, "not_authenticated", "Entre na sua conta para continuar.")
    if not token:
        raise unauthenticated
    row = db.execute(
        select(AuthSession, User, Company)
        .join(User, User.id == AuthSession.user_id)
        .join(Company, Company.id == User.company_id)
        .where(AuthSession.token_hash == sha256(token))
    ).one_or_none()
    now = datetime.now(UTC)
    if row is None:
        raise unauthenticated
    session, user, company = row
    if not user.is_active or session.expires_at <= now:
        raise unauthenticated
    if session.last_seen_at <= now - IDLE_TIMEOUT:
        raise unauthenticated
    if session.last_seen_at <= now - _TOUCH_INTERVAL:
        session.last_seen_at = now
    return AuthContext(user=user, company=company, session=session)


def logout(db: Session, auth: AuthContext) -> None:
    db.delete(auth.session)
    audit.record(
        db,
        company_id=auth.company.id,
        actor_user_id=auth.user.id,
        action="auth.logout",
        entity_type="user",
        entity_id=auth.user.id,
    )
