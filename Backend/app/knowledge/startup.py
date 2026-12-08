"""Startup wiring: pgvector extension, listeners, background (re)index."""
from __future__ import annotations

import logging
import threading

from sqlalchemy import select, text

from app.knowledge.revisions import register_listeners

log = logging.getLogger(__name__)


def ensure_vector_extension(engine) -> None:
    """Idempotent. Call before create_all so the Vector column can be created."""
    with engine.begin() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))


def _has_sources(db) -> bool:
    from app.models.tables import AboutMe, Blog, Experience, SiteSettings, Testimonial, Work

    return any(db.scalar(select(m.id).limit(1)) is not None
               for m in (AboutMe, Experience, Work, Blog, Testimonial, SiteSettings))


def _reindex_at_boot() -> None:
    from app.database.core import SessionLocal
    from app.knowledge.indexer import reindex_all

    try:
        with SessionLocal() as db:
            # Always rebuild at boot: cheap (tens of chunks) and it also picks up rows
            # written while the listeners were off (seed script, failed reindex) and
            # resume files replaced on disk.
            if _has_sources(db):
                db.rollback()
                log.info("knowledge index rebuilt: %d chunks", reindex_all(db))
    except Exception:  # noqa: BLE001 — the site must boot even if indexing can't
        log.exception("startup knowledge reindex failed")


def init_knowledge(engine) -> None:
    ensure_vector_extension(engine)
    register_listeners()
    threading.Thread(target=_reindex_at_boot, daemon=True).start()
