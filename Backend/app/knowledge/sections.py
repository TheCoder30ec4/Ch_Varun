"""Current site content by section, for the agent's get_section tool."""
from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import select

from app.models.tables import AboutMe, Blog, Experience, SiteSettings, Testimonial, Work

# name -> (model, where-clause or None, order-by)
_SECTIONS = {
    "about": (AboutMe, None, AboutMe.created_at),
    "experience": (Experience, None, Experience.sort_order),
    "works": (Work, None, Work.sort_order),
    "blogs": (Blog, Blog.published.is_(True), Blog.date_published.desc().nulls_last()),
    "testimonials": (Testimonial, Testimonial.published.is_(True), Testimonial.sort_order),
    "settings": (SiteSettings, None, SiteSettings.created_at),
}


def _plain(v):
    if isinstance(v, datetime):
        return v.isoformat()
    if isinstance(v, uuid.UUID):
        return str(v)
    return v


def get_section(db, name: str) -> dict:
    if name not in _SECTIONS:
        raise ValueError(f"unknown section {name!r}; expected one of {sorted(_SECTIONS)}")
    model, where, order = _SECTIONS[name]
    stmt = select(model).order_by(order)
    if where is not None:
        stmt = stmt.where(where)
    items = [
        {c.name: _plain(getattr(row, c.name)) for c in model.__table__.columns}
        for row in db.scalars(stmt)
    ]
    stamps = [i["updated_at"] for i in items if i.get("updated_at")]
    return {"section": name, "updated_at": max(stamps) if stamps else None, "items": items}
