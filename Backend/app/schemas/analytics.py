"""Schemas for analytics ingest and dashboard summary."""
from __future__ import annotations

from pydantic import BaseModel


class PageViewIn(BaseModel):
    path: str
    referrer: str | None = None
    country: str | None = None
    session_id: str | None = None
    duration_ms: int | None = None


class StatCard(BaseModel):
    label: str
    value: str
    change: str | None = None
    trend: str | None = None  # "up" | "down"


class TopPage(BaseModel):
    path: str
    views: int


class AnalyticsSummary(BaseModel):
    total_views: int
    unique_visitors: int
    avg_session_ms: int
    top_pages: list[TopPage]
    stats: list[StatCard]
