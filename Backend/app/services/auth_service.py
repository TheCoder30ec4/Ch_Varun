"""TOTP verification + JWT issue/verify, and the FastAPI auth dependency.

Auth flow:
  1. You enrol once: run `python -m app.auth.totp_setup`, scan the QR with
     Microsoft/Google Authenticator, put the printed secret in ADMIN_TOTP_SECRET.
  2. POST /auth/login with { email, code } where `code` is the current 6-digit
     code from the app. On success you get a JWT.
  3. Send `Authorization: Bearer <jwt>` on every write endpoint.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pyotp
from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

from app.config import settings

ALGORITHM = "HS256"
_bearer = HTTPBearer(auto_error=True)


def verify_totp(code: str) -> bool:
    """Check a 6-digit code against the configured TOTP secret.

    `valid_window=1` tolerates one 30s step of clock drift.
    """
    if not settings.admin_totp_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="ADMIN_TOTP_SECRET is not configured. Run `python -m app.auth.totp_setup`.",
        )
    totp = pyotp.TOTP(settings.admin_totp_secret)
    return totp.verify(code, valid_window=1)


def _make_token(subject: str, token_type: str, minutes: int) -> tuple[str, int]:
    expires_in = minutes * 60
    expire = datetime.now(timezone.utc) + timedelta(seconds=expires_in)
    payload = {"sub": subject, "type": token_type, "exp": expire}
    token = jwt.encode(payload, settings.jwt_secret, algorithm=ALGORITHM)
    return token, expires_in


def create_access_token(subject: str) -> tuple[str, int]:
    """Short-lived access token (15 min). Returns (jwt, expires_in_seconds)."""
    return _make_token(subject, "access", settings.access_token_minutes)


def create_refresh_token(subject: str) -> tuple[str, int]:
    """Longer-lived refresh token. Returns (jwt, expires_in_seconds)."""
    return _make_token(subject, "refresh", settings.refresh_token_minutes)


def verify_refresh_token(token: str) -> str:
    """Validate a refresh token and return its subject, or raise 401."""
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session")
    if payload.get("type") != "refresh" or payload.get("sub") != settings.admin_email:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid session")
    return payload["sub"]


def require_admin(
    creds: HTTPAuthorizationCredentials = Depends(_bearer),
) -> str:
    """Dependency guarding write endpoints. Returns the admin email (subject)."""
    try:
        payload = jwt.decode(creds.credentials, settings.jwt_secret, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    # Refresh tokens must not be usable as access tokens. (Tokens minted before
    # the type claim existed are treated as access for backward compatibility.)
    if payload.get("type") == "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type")
    sub = payload.get("sub")
    if sub != settings.admin_email:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
    return sub


def require_admin_with_totp(
    sub: str = Depends(require_admin),
    x_totp_code: str | None = Header(default=None),
) -> str:
    """Step-up guard for impactful changes: valid JWT *and* a fresh TOTP code.

    The frontend re-prompts for the current 6-digit code and sends it in the
    `X-TOTP-Code` header. This proves the operator is present right now, not
    just holding a still-valid session token.
    """
    if not x_totp_code:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="This action requires re-entering your authenticator code.",
        )
    if not verify_totp(x_totp_code.strip()):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid authenticator code")
    return sub
