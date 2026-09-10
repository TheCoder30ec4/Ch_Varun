"""Analytics business logic: record page views and aggregate dashboard stats."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.tables import ChatMessage, PageView
from app.schemas.analytics import (
    AnalyticsSummary,
    ChatLogIn,
    ChatMessageOut,
    GeoPoint,
    PageViewIn,
    StatCard,
    TopPage,
    VisitorLog,
)


def _fmt(n: int) -> str:
    if n >= 1_000_000:
        return f"{n / 1_000_000:.1f}M"
    if n >= 1_000:
        return f"{n / 1_000:.1f}K"
    return str(n)


# Sentinel `path` for resume downloads, so they live in page_views alongside
# real page views without a table of their own.
RESUME_DOWNLOAD_PATH = "/resume/download"


def client_ip(request: Request) -> str | None:
    """Real client IP, preferring proxy headers over the socket peer.

    Render (and any CDN in front of it) terminates TLS, so `request.client`
    is the proxy -- the original address arrives in these headers instead.
    """
    cf = request.headers.get("cf-connecting-ip")
    if cf:
        return cf
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        # Left-most entry is the original client; the rest are proxy hops.
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else None


def record_download(db: Session, request: Request) -> PageView:
    """Count one resume download as a page view on the sentinel path."""
    pv = PageView(
        path=RESUME_DOWNLOAD_PATH,
        referrer=request.headers.get("referer"),
        user_agent=request.headers.get("user-agent"),
        ip=client_ip(request),
    )
    db.add(pv)
    db.commit()
    return pv


def record_view(
    db: Session,
    body: PageViewIn,
    user_agent: str | None,
    ip: str | None = None,
) -> PageView:
    """Store one page view.

    `ip` comes from the request/proxy headers when available and wins over the
    client-supplied value, which anyone could forge.
    """
    pv = PageView(
        path=body.path,
        referrer=body.referrer,
        country=body.country,
        session_id=body.session_id,
        duration_ms=body.duration_ms,
        user_agent=user_agent,
        ip=ip or body.ip,
        city=body.city,
        region=body.region,
        timezone=body.timezone,
        isp=body.isp,
    )
    db.add(pv)
    db.commit()
    return pv


def summarize(db: Session, days: int = 30) -> AnalyticsSummary:
    since = datetime.now(timezone.utc) - timedelta(days=days)
    base = select(PageView).where(PageView.created_at >= since).subquery()
    # Downloads share the page_views table, so view stats must exclude the
    # sentinel path or a download would also register as a page view.
    views = (
        select(PageView)
        .where(PageView.created_at >= since, PageView.path != RESUME_DOWNLOAD_PATH)
        .subquery()
    )

    total_views = db.scalar(select(func.count()).select_from(views)) or 0
    unique_visitors = (
        db.scalar(select(func.count(func.distinct(views.c.session_id))).select_from(views)) or 0
    )
    avg_session = db.scalar(select(func.avg(views.c.duration_ms)).select_from(views)) or 0

    unique_ips = (
        db.scalar(select(func.count(func.distinct(base.c.ip))).select_from(base)) or 0
    )
    countries = (
        db.scalar(select(func.count(func.distinct(base.c.country))).select_from(base)) or 0
    )

    top_rows = db.execute(
        select(views.c.path, func.count().label("views"))
        .group_by(views.c.path)
        .order_by(func.count().desc())
        .limit(5)
    ).all()
    top_pages = [TopPage(path=r.path, views=r.views) for r in top_rows]

    # Map dots: one per city (falling back to country), carrying a sample IP so
    # clicking a dot can filter the log below it.
    geo_rows = db.execute(
        select(
            base.c.city,
            base.c.region,
            base.c.country,
            func.min(base.c.ip).label("ip"),
            func.count().label("views"),
            func.count(func.distinct(base.c.ip)).label("unique_visitors"),
            func.max(base.c.created_at).label("last_seen"),
        )
        .where(base.c.country.isnot(None))
        .group_by(base.c.city, base.c.region, base.c.country)
        .order_by(func.count().desc())
        .limit(200)
    ).all()
    geo = [
        GeoPoint(
            ip=r.ip,
            city=r.city,
            region=r.region,
            country=r.country,
            views=r.views,
            unique_visitors=r.unique_visitors,
            last_seen=r.last_seen,
        )
        for r in geo_rows
    ]

    resume_downloads = db.scalar(
        select(func.count())
        .select_from(base)
        .where(base.c.path == RESUME_DOWNLOAD_PATH)
    ) or 0

    stats = [
        StatCard(label="Total Views", value=_fmt(total_views)),
        StatCard(label="Resume Downloads", value=_fmt(resume_downloads)),
        StatCard(label="Unique Visitors", value=_fmt(unique_ips)),
        StatCard(label="Countries", value=str(countries)),
        StatCard(label="Avg. Session", value=f"{int(avg_session) // 1000}s"),
    ]

    return AnalyticsSummary(
        total_views=total_views,
        unique_visitors=unique_visitors,
        unique_ips=unique_ips,
        countries=countries,
        avg_session_ms=int(avg_session),
        resume_downloads=resume_downloads,
        top_pages=top_pages,
        stats=stats,
        geo=geo,
    )


def list_visits(
    db: Session,
    days: int = 30,
    ip: str | None = None,
    country: str | None = None,
    city: str | None = None,
    limit: int = 200,
) -> list[VisitorLog]:
    """Recent page views, newest first, optionally filtered.

    Backs the dashboard log table — clicking a point on the map filters by its
    city/country, and a row's IP narrows it to one visitor.
    """
    since = datetime.now(timezone.utc) - timedelta(days=days)
    stmt = select(PageView).where(PageView.created_at >= since)

    if ip:
        stmt = stmt.where(PageView.ip == ip)
    if country:
        stmt = stmt.where(PageView.country == country)
    if city:
        stmt = stmt.where(PageView.city == city)

    rows = db.scalars(
        stmt.order_by(PageView.created_at.desc()).limit(min(limit, 1000))
    ).all()
    return [VisitorLog.model_validate(r, from_attributes=True) for r in rows]


def record_chat(db: Session, body: ChatLogIn, ip: str | None = None) -> int:
    """Store one chat exchange. Returns how many turns were saved.

    Called by the chat Worker after it answers, so the admin can read the
    conversation alongside that visitor's page views.
    """
    rows = [
        ChatMessage(
            session_id=body.session_id,
            role="assistant" if t.role == "assistant" else "user",
            content=t.content[:8000],
            ip=ip or body.ip,
            country=body.country,
            city=body.city,
        )
        for t in body.messages
        if t.content and t.content.strip()
    ]
    if not rows:
        return 0
    db.add_all(rows)
    db.commit()
    return len(rows)


def list_chats(
    db: Session,
    days: int = 30,
    ip: str | None = None,
    session_id: str | None = None,
    limit: int = 200,
) -> list[ChatMessageOut]:
    """Chat turns, newest first, optionally filtered to one visitor."""
    since = datetime.now(timezone.utc) - timedelta(days=days)
    stmt = select(ChatMessage).where(ChatMessage.created_at >= since)

    if ip:
        stmt = stmt.where(ChatMessage.ip == ip)
    if session_id:
        stmt = stmt.where(ChatMessage.session_id == session_id)

    rows = db.scalars(
        stmt.order_by(ChatMessage.created_at.desc()).limit(min(limit, 1000))
    ).all()
    return [ChatMessageOut.model_validate(r, from_attributes=True) for r in rows]
