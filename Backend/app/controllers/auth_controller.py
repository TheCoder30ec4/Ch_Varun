"""Authentication endpoints.

Session model:
  - Login (email + TOTP) returns a short-lived **access token** (15 min) in the
    JSON body and sets a longer-lived **refresh token** in an httpOnly cookie.
  - While the admin is active, the frontend calls /auth/refresh before the
    access token expires to get a fresh one (the refresh cookie is rotated too).
  - 15 min of inactivity → the frontend stops refreshing, the access token
    expires, and the user is redirected to login.
  - /auth/logout clears the refresh cookie.
"""
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status

from app.services.auth_service import (
    create_access_token,
    create_refresh_token,
    verify_refresh_token,
    verify_totp,
)
from app.config import settings
from app.services.rate_limit import rate_limit
from app.schemas.auth import LoginRequest, TokenResponse

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_refresh_cookie(response: Response, token: str, max_age: int) -> None:
    response.set_cookie(
        key=settings.refresh_cookie_name,
        value=token,
        max_age=max_age,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        domain=settings.cookie_domain or None,
        path="/auth",  # cookie only sent to /auth/* (refresh, logout)
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        key=settings.refresh_cookie_name,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        domain=settings.cookie_domain or None,
        path="/auth",
    )


@router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(rate_limit("login", 5, 60))],
)
def login(body: LoginRequest, response: Response) -> TokenResponse:
    """Exchange admin email + a current authenticator code for a session."""
    # Check the code even for a wrong email so both failures look the same.
    email_ok = bool(settings.admin_email) and body.email.lower() == settings.admin_email.lower()
    code_ok = verify_totp(body.code)
    if not (email_ok and code_ok):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    access, expires_in = create_access_token(settings.admin_email)
    refresh, refresh_age = create_refresh_token(settings.admin_email)
    _set_refresh_cookie(response, refresh, refresh_age)
    return TokenResponse(access_token=access, expires_in=expires_in)


@router.post("/refresh", response_model=TokenResponse)
def refresh(request: Request, response: Response) -> TokenResponse:
    """Issue a fresh access token from the refresh cookie, rotating the cookie.

    Called by the frontend while the admin is active. Fails (401) if the refresh
    cookie is missing or expired — the frontend then redirects to login.
    """
    cookie = request.cookies.get(settings.refresh_cookie_name)
    if not cookie:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="No active session")

    subject = verify_refresh_token(cookie)  # raises 401 if invalid/expired
    access, expires_in = create_access_token(subject)
    # Rotate the refresh token (sliding window up to its absolute cap).
    new_refresh, refresh_age = create_refresh_token(subject)
    _set_refresh_cookie(response, new_refresh, refresh_age)
    return TokenResponse(access_token=access, expires_in=expires_in)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response) -> None:
    """Clear the refresh cookie, ending the session."""
    _clear_refresh_cookie(response)
