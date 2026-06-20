"""Analytics endpoints: public page-view ingest + admin dashboard summary."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.database.core import get_db
from app.schemas.analytics import AnalyticsSummary, PageViewIn
from app.services import analytics_service
from app.services.auth_service import require_admin

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.post("/collect", status_code=status.HTTP_202_ACCEPTED)
def collect(body: PageViewIn, request: Request, db: Session = Depends(get_db)) -> dict:
    """Record a page view. Called from the public site — no auth."""
    analytics_service.record_view(db, body, request.headers.get("user-agent"))
    return {"ok": True}


@router.get("/summary", response_model=AnalyticsSummary)
def summary(
    days: int = 30, db: Session = Depends(get_db), _: str = Depends(require_admin)
) -> AnalyticsSummary:
    """Aggregate stats for the admin dashboard over the last `days` days."""
    return analytics_service.summarize(db, days)
