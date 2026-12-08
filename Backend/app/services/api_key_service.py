"""API keys for the MCP endpoint: create, list, revoke, authenticate."""
from __future__ import annotations

import hashlib
import hmac
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.core import SessionLocal
from app.models.tables import ApiKey, McpConfig

KEY_PREFIX = "chv_"
_TOUCH_EVERY = timedelta(minutes=1)  # don't write last_used_at on every call


def _hash(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()


def is_enabled(db: Session) -> bool:
    row = db.get(McpConfig, 1)
    return True if row is None else row.enabled


def set_enabled(db: Session, enabled: bool) -> bool:
    row = db.get(McpConfig, 1) or McpConfig(id=1)
    row.enabled = enabled
    db.add(row)
    db.commit()
    return enabled


def list_keys(db: Session) -> list[ApiKey]:
    return list(db.scalars(select(ApiKey).order_by(ApiKey.created_at.desc())).all())


def create_key(db: Session, name: str) -> tuple[ApiKey, str]:
    """Returns (row, plaintext key). The plaintext is never stored."""
    key = KEY_PREFIX + secrets.token_urlsafe(32)
    row = ApiKey(name=name.strip(), prefix=key[:10], key_hash=_hash(key))
    db.add(row)
    db.commit()
    db.refresh(row)
    return row, key


def revoke_key(db: Session, key_id: uuid.UUID) -> bool:
    row = db.get(ApiKey, key_id)
    if row is None:
        return False
    db.delete(row)
    db.commit()
    return True


def authenticate(key: str) -> bool:
    """True when the MCP endpoint is on and `key` matches a stored key."""
    if not key.startswith(KEY_PREFIX) or len(key) > 100:
        return False
    digest = _hash(key)
    with SessionLocal() as db:
        if not is_enabled(db):
            return False
        row = db.scalar(select(ApiKey).where(ApiKey.key_hash == digest))
        if row is None or not hmac.compare_digest(row.key_hash, digest):
            return False
        now = datetime.now(timezone.utc)
        if row.last_used_at is None or now - row.last_used_at > _TOUCH_EVERY:
            row.last_used_at = now
            db.commit()
        return True
