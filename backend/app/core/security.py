import hashlib
import secrets

from argon2 import PasswordHasher
from argon2.exceptions import Argon2Error

# 19 MiB e 2 iterações (recomendação OWASP); cabe nos 512 MB do servidor gratuito.
_hasher = PasswordHasher(memory_cost=19_456, time_cost=2, parallelism=1)
# Usado quando o e-mail não existe, para o tempo de resposta não revelar contas.
_DUMMY_HASH = _hasher.hash(secrets.token_urlsafe(32))


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str | None, password: str) -> bool:
    try:
        _hasher.verify(password_hash or _DUMMY_HASH, password)
    except Argon2Error:
        return False
    return password_hash is not None


def new_token() -> str:
    return secrets.token_urlsafe(32)


def sha256(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()
