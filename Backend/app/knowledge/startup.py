"""Startup wiring: pgvector extension, listeners, background (re)index."""
from __future__ import annotations

import logging
import threading

from sqlalchemy import func, select, text

from app.knowledge.revisions import register_listeners

log = logging.getLogger(__name__)


def ensure_vector_extension(engine) -> None:
    """Idempotent. Call before create_all so the Vector column can be created."""
    with engine.begin() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))


def _is_stale(db) -> bool:
    from app.models.tables import AboutMe, Blog, Experience, KnowledgeChunk, SiteSettings, Testimonial, Work

    def one(stmt):
        value = db.scalar(stmt)
        db.rollback()  # one lock at a time, so a concurrent TRUNCATE can't deadlock with us
        return value

    sources = (AboutMe, Experience, Work, Blog, Testimonial, SiteSettings)
    if not one(select(func.count()).select_from(KnowledgeChunk)):
        return any(one(select(m.id).limit(1)) is not None for m in sources)  # else nothing to index
    indexed = one(select(func.max(KnowledgeChunk.indexed_at)))
    return any((n := one(select(func.max(m.updated_at)))) and n > indexed for m in sources)


def _reindex_if_stale() -> None:
    from app.database.core import SessionLocal
    from app.knowledge.indexer import reindex_all

    try:
        with SessionLocal() as db:
            if _is_stale(db):
                log.info("knowledge index rebuilt: %d chunks", reindex_all(db))
    except Exception:  # noqa: BLE001 — the site must boot even if indexing can't
        log.exception("startup knowledge reindex failed")


def init_knowledge(engine) -> None:
    ensure_vector_extension(engine)
    register_listeners()
    threading.Thread(target=_reindex_if_stale, daemon=True).start()
