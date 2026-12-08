"""Vector search over knowledge chunks."""
from __future__ import annotations

from sqlalchemy import select

from app.knowledge.embedder import embed
from app.knowledge.resume import resume_text  # noqa: F401  (re-exported: agent tools import from here)
from app.knowledge.revisions import recent_changes  # noqa: F401
from app.knowledge.sections import get_section  # noqa: F401
from app.models.tables import KnowledgeChunk


def search(db, query: str, k: int = 6, source_types: list[str] | None = None) -> list[dict]:
    qvec = embed([query])[0]
    dist = KnowledgeChunk.embedding.cosine_distance(qvec)
    stmt = select(KnowledgeChunk, dist.label("dist")).order_by(dist).limit(k)
    if source_types:
        stmt = stmt.where(KnowledgeChunk.source_type.in_(source_types))
    return [
        {
            "source_type": c.source_type,
            "source_id": c.source_id,
            "title": c.title,
            "content": c.content,
            "source_updated_at": c.source_updated_at.isoformat() if c.source_updated_at else None,
            "score": 1.0 - float(d),
        }
        for c, d in db.execute(stmt)
    ]
