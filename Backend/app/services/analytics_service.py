"""Analytics business logic: record page views and aggregate dashboard stats."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.tables import PageView
from app.schemas.analytics import AnalyticsSummary, PageViewIn, StatCard, TopPage


def _fmt(n: int) -> str:
    if n >= 1_000_000:
        return f"{n / 1_000_000:.1f}M"
    if n >= 1_000:
        return f"{n / 1_000:.1f}K"
    return str(n)


def record_view(db: Session, body: PageViewIn, user_agent: str | None) -> PageView:
    pv = PageView(
        path=body.path,
        referrer=body.referrer,
        country=body.country,
        session_id=body.session_id,
        duration_ms=body.duration_ms,
        user_agent=user_agent,
    )
    db.add(pv)
    db.commit()
    return pv


def summarize(db: Session, days: int = 30) -> AnalyticsSummary:
    since = datetime.now(timezone.utc) - timedelta(days=days)
    base = select(PageView).where(PageView.created_at >= since).subquery()

    total_views = db.scalar(select(func.count()).select_from(base)) or 0
    unique_visitors = (
        db.scalar(select(func.count(func.distinct(base.c.session_id))).select_from(base)) or 0
    )
    avg_session = db.scalar(select(func.avg(base.c.duration_ms)).select_from(base)) or 0

    top_rows = db.execute(
        select(base.c.path, func.count().label("views"))
        .group_by(base.c.path)
        .order_by(func.count().desc())
        .limit(5)
    ).all()
    top_pages = [TopPage(path=r.path, views=r.views) for r in top_rows]

    stats = [
        StatCard(label="Total Views", value=_fmt(total_views)),
        StatCard(label="Unique Visitors", value=_fmt(unique_visitors)),
        StatCard(label="Avg. Session", value=f"{int(avg_session) // 1000}s"),
        StatCard(label="Tracked Pages", value=str(len(top_pages))),
    ]

    return AnalyticsSummary(
        total_views=total_views,
        unique_visitors=unique_visitors,
        avg_session_ms=int(avg_session),
        top_pages=top_pages,
        stats=stats,
    )
