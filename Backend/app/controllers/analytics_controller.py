"""Analytics endpoints: public page-view ingest + admin dashboard summary."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.config import settings as cfg
from app.database.core import get_db
from app.schemas.analytics import (
    AnalyticsSummary,
    ChatLogIn,
    ChatMessageOut,
    PageViewIn,
    VisitorLog,
)
from app.services import analytics_service
from app.services.auth_service import require_admin

router = APIRouter(prefix="/analytics", tags=["analytics"])


def _client_ip(request: Request) -> str | None:
    """Real client IP, preferring proxy headers over the socket peer.

    Render (and any CDN in front of it) terminates TLS, so `request.client`
    is the proxy — the original address arrives in these headers instead.
    """
    cf = request.headers.get("cf-connecting-ip")
    if cf:
        return cf
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        # Left-most entry is the original client; the rest are proxy hops.
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else None


@router.post("/collect", status_code=status.HTTP_202_ACCEPTED)
def collect(body: PageViewIn, request: Request, db: Session = Depends(get_db)) -> dict:
    """Record a page view. Called from the public site — no auth.

    Geo normally arrives in the body (resolved by the Cloudflare Worker), but
    fall back to Cloudflare's own request headers when the site is served
    through Cloudflare without the Worker in the path.
    """
    if not body.country:
        body.country = request.headers.get("cf-ipcountry")
    if not body.city:
        body.city = request.headers.get("cf-ipcity")

    analytics_service.record_view(
        db, body, request.headers.get("user-agent"), _client_ip(request)
    )
    return {"ok": True}


@router.get("/summary", response_model=AnalyticsSummary)
def summary(
    days: int = 30, db: Session = Depends(get_db), _: str = Depends(require_admin)
) -> AnalyticsSummary:
    """Aggregate stats for the admin dashboard over the last `days` days."""
    return analytics_service.summarize(db, days)


@router.get("/visits", response_model=list[VisitorLog])
def visits(
    days: int = 30,
    ip: str | None = None,
    country: str | None = None,
    city: str | None = None,
    limit: int = 200,
    db: Session = Depends(get_db),
    _: str = Depends(require_admin),
) -> list[VisitorLog]:
    """Raw visit log for the dashboard, filterable by IP / country / city.

    Admin-only: these rows contain visitor IP addresses.
    """
    return analytics_service.list_visits(db, days, ip, country, city, limit)


@router.post("/chat", status_code=status.HTTP_202_ACCEPTED)
def log_chat(body: ChatLogIn, request: Request, db: Session = Depends(get_db)) -> dict:
    """Record a chat exchange, posted by the Cloudflare chat Worker.

    Shares the cache refresh secret rather than being open: without it anyone
    could forge transcripts into the admin view.
    """
    token = (request.headers.get("authorization") or "").removeprefix("Bearer ").strip()
    if not cfg.cache_refresh_secret or token != cfg.cache_refresh_secret:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "unauthorized")

    saved = analytics_service.record_chat(db, body, _client_ip(request))
    return {"ok": True, "saved": saved}


@router.get("/chats", response_model=list[ChatMessageOut])
def chats(
    days: int = 30,
    ip: str | None = None,
    session_id: str | None = None,
    limit: int = 200,
    db: Session = Depends(get_db),
    _: str = Depends(require_admin),
) -> list[ChatMessageOut]:
    """Chat transcripts for the dashboard, filterable by IP or session."""
    return analytics_service.list_chats(db, days, ip, session_id, limit)
