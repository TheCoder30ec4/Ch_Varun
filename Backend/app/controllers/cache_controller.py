"""Single aggregate endpoint for the Redis cache warmer.

Instead of the cache server hitting every content endpoint separately, it
pulls one JSON blob here and populates its own keys from it.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.core import get_db
from app.models.tables import Blog, Experience, Work
from app.schemas.about import AboutOut
from app.schemas.content import BlogOut, ExperienceOut, WorkOut
from app.schemas.settings import SettingsOut
from app.services import about_service, content_service, settings_service

router = APIRouter(prefix="/cache", tags=["cache"])


@router.get("/snapshot")
def get_snapshot(db: Session = Depends(get_db)) -> dict:
    experiences = content_service.list_all(db, Experience, Experience.sort_order, Experience.created_at.desc())
    works = content_service.list_all(db, Work, Work.sort_order, Work.created_at.desc())
    blogs = content_service.list_all(db, Blog, Blog.date_published.desc())

    return {
        "experiences": [ExperienceOut.model_validate(e).model_dump(mode="json") for e in experiences],
        "works": [WorkOut.model_validate(w).model_dump(mode="json") for w in works],
        "blogs": [BlogOut.model_validate(b).model_dump(mode="json") for b in blogs if b.published],
        "about": AboutOut.model_validate(about_service.get_about(db)).model_dump(mode="json"),
        "settings": settings_service.to_out(settings_service.get_settings(db)).model_dump(mode="json"),
    }
