"""Schemas for analytics ingest and dashboard summary."""
from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class PageViewIn(BaseModel):
    path: str = Field(max_length=2048)
    referrer: str | None = Field(default=None, max_length=2048)
    country: str | None = Field(default=None, max_length=100)
    session_id: str | None = Field(default=None, max_length=128)
    duration_ms: int | None = Field(default=None, ge=0, le=86_400_000)
    # Geo/network resolved by the Cloudflare Worker and forwarded by the client.
    # Client-supplied, so treat as untrusted hints — the IP is re-derived from
    # the request itself where the proxy provides it.
    ip: str | None = Field(default=None, max_length=45)
    city: str | None = Field(default=None, max_length=100)
    region: str | None = Field(default=None, max_length=100)
    timezone: str | None = Field(default=None, max_length=64)
    isp: str | None = Field(default=None, max_length=200)


class StatCard(BaseModel):
    label: str
    value: str
    change: str | None = None
    trend: str | None = None  # "up" | "down"


class TopPage(BaseModel):
    path: str
    views: int


class GeoPoint(BaseModel):
    """One dot on the dashboard map — visitors grouped by city."""

    ip: str | None = None
    city: str | None = None
    region: str | None = None
    country: str | None = None
    views: int
    unique_visitors: int
    last_seen: datetime


class VisitorLog(BaseModel):
    """A single page view, for the dashboard log table."""

    id: uuid.UUID
    path: str
    ip: str | None = None
    city: str | None = None
    region: str | None = None
    country: str | None = None
    timezone: str | None = None
    isp: str | None = None
    referrer: str | None = None
    user_agent: str | None = None
    session_id: str | None = None
    duration_ms: int | None = None
    created_at: datetime


class AnalyticsSummary(BaseModel):
    total_views: int
    unique_visitors: int
    # Distinct IPs — a truer "people" count than session ids, which reset per tab.
    unique_ips: int
    countries: int
    avg_session_ms: int
    resume_downloads: int = 0
    top_pages: list[TopPage]
    stats: list[StatCard]
    geo: list[GeoPoint]


class ChatTurnIn(BaseModel):
    role: str
    content: str


class ChatLogIn(BaseModel):
    """One exchange posted by the chat Worker after it replies."""

    session_id: str | None = None
    messages: list[ChatTurnIn]
    ip: str | None = None
    country: str | None = None
    city: str | None = None


class ChatMessageOut(BaseModel):
    id: uuid.UUID
    session_id: str | None = None
    role: str
    content: str
    ip: str | None = None
    country: str | None = None
    city: str | None = None
    created_at: datetime
