"""Embedding generation + sync into the pgvector `embeddings` table.

Open-source, free: uses sentence-transformers locally (no API key). The model
is loaded lazily on first use so importing this module stays cheap (e.g. during
tests or migrations).
"""
from __future__ import annotations

import uuid

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.config import settings
from app.models.tables import Embedding

_model = None


def _get_model():
    global _model
    if _model is None:
        # Imported lazily — pulls in torch, which is heavy.
        from sentence_transformers import SentenceTransformer

        _model = SentenceTransformer(settings.embedding_model)
    return _model


def embed_texts(texts: list[str]) -> list[list[float]]:
    """Return one embedding vector per input text."""
    if not texts:
        return []
    model = _get_model()
    vectors = model.encode(texts, normalize_embeddings=True, convert_to_numpy=True)
    return [v.tolist() for v in vectors]


def _chunk(text: str, max_chars: int = 1200, overlap: int = 150) -> list[str]:
    """Split long text into overlapping character windows.

    Cheap and good enough for portfolio-sized content. Short text → one chunk.
    """
    text = (text or "").strip()
    if len(text) <= max_chars:
        return [text] if text else []
    chunks: list[str] = []
    start = 0
    while start < len(text):
        end = start + max_chars
        chunks.append(text[start:end])
        start = end - overlap
    return chunks


def sync_embeddings(db: Session, *, source_type: str, source_id: uuid.UUID, text: str) -> int:
    """Re-embed a content row: delete old chunks, insert fresh ones.

    Call this after every create/update of an experience/work/blog. Returns the
    number of chunks written. The caller commits.
    """
    db.execute(
        delete(Embedding).where(
            Embedding.source_type == source_type,
            Embedding.source_id == source_id,
        )
    )

    chunks = _chunk(text)
    if not chunks:
        return 0

    vectors = embed_texts(chunks)
    for i, (chunk, vec) in enumerate(zip(chunks, vectors)):
        db.add(
            Embedding(
                source_type=source_type,
                source_id=source_id,
                chunk_index=i,
                content=chunk,
                embedding=vec,
            )
        )
    return len(chunks)


def delete_embeddings(db: Session, *, source_type: str, source_id: uuid.UUID) -> None:
    """Remove all vector chunks for a deleted content row. Caller commits."""
    db.execute(
        delete(Embedding).where(
            Embedding.source_type == source_type,
            Embedding.source_id == source_id,
        )
    )


def search(db: Session, query: str, *, limit: int = 5, source_type: str | None = None):
    """Cosine-similarity search over stored chunks — the RAG retrieval entrypoint.

    Returns a list of (Embedding, distance) tuples, nearest first. `distance` is
    pgvector cosine distance (0 = identical, 2 = opposite).
    """
    [query_vec] = embed_texts([query])
    distance = Embedding.embedding.cosine_distance(query_vec).label("distance")
    stmt = select(Embedding, distance)
    if source_type:
        stmt = stmt.where(Embedding.source_type == source_type)
    stmt = stmt.order_by(distance).limit(limit)
    return [(row[0], row[1]) for row in db.execute(stmt).all()]
