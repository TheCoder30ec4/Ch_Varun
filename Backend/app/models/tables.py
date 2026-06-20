
"""SQLAlchemy ORM models.

Content tables (experience, work, blog) mirror the shapes the frontend already
uses. Each has a companion row in `embeddings` so the RAG agent can do semantic
retrieval over all content from one place.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone

from pgvector.sqlalchemy import Vector
from sqlalchemy import String, Text, Integer, DateTime, JSON, Index
from sqlalchemy.dialects.postgresql import UUID, ARRAY
from sqlalchemy.orm import Mapped, mapped_column

from app.config import settings
from app.database.core import Base


def _uuid() -> uuid.UUID:
    return uuid.uuid4()


def _now() -> datetime:
    return datetime.now(timezone.utc)


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_now, onupdate=_now
    )


class Experience(TimestampMixin, Base):
    __tablename__ = "experiences"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=_uuid)
    slug: Mapped[str] = mapped_column(String(160), unique=True, index=True)
    year: Mapped[str] = mapped_column(String(40))
    title: Mapped[str] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(200))
    logo: Mapped[str | None] = mapped_column(String(500), nullable=True)
    image: Mapped[str | None] = mapped_column(String(500), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    # [{ "name": str, "description": str }, ...]
    projects: Mapped[list | None] = mapped_column(JSON, default=list)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


class Work(TimestampMixin, Base):
    __tablename__ = "works"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=_uuid)
    slug: Mapped[str] = mapped_column(String(160), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    bullets: Mapped[list | None] = mapped_column(ARRAY(String), default=list)
    tags: Mapped[list | None] = mapped_column(ARRAY(String), default=list)
    link: Mapped[str | None] = mapped_column(String(500), nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


class Blog(TimestampMixin, Base):
    __tablename__ = "blogs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=_uuid)
    slug: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(300))
    excerpt: Mapped[str | None] = mapped_column(Text, nullable=True)
    tags: Mapped[list | None] = mapped_column(ARRAY(String), default=list)
    reading: Mapped[str | None] = mapped_column(String(40), nullable=True)
    category: Mapped[str | None] = mapped_column(String(80), nullable=True)
    image: Mapped[str | None] = mapped_column(String(700), nullable=True)
    content: Mapped[str] = mapped_column(Text, default="")
    date_published: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    published: Mapped[bool] = mapped_column(default=True)


class BlogImage(Base):
    """An image/GIF uploaded for use inside blog markdown.

    The bytes live on disk (under upload_dir/blog-images); this row keeps the
    metadata and the on-disk filename. Served at /blogs/images/{id}.
    """

    __tablename__ = "blog_images"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=_uuid)
    filename: Mapped[str] = mapped_column(String(300))  # on-disk name
    original_name: Mapped[str | None] = mapped_column(String(300), nullable=True)
    content_type: Mapped[str] = mapped_column(String(80))
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Embedding(Base):
    """One vector chunk belonging to a content row.

    `source_type` + `source_id` point back at the owning experience/work/blog so
    a retrieval hit can be traced to its source. Stored generically so the RAG
    agent queries a single table.
    """

    __tablename__ = "embeddings"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=_uuid)
    source_type: Mapped[str] = mapped_column(String(40), index=True)  # experience | work | blog
    source_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), index=True)
    chunk_index: Mapped[int] = mapped_column(Integer, default=0)
    content: Mapped[str] = mapped_column(Text)
    embedding: Mapped[list[float]] = mapped_column(Vector(settings.embedding_dim))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# Approximate-nearest-neighbour index for fast cosine similarity search.
Index(
    "ix_embeddings_vector",
    Embedding.embedding,
    postgresql_using="hnsw",
    postgresql_with={"m": 16, "ef_construction": 64},
    postgresql_ops={"embedding": "vector_cosine_ops"},
)


class SiteSettings(TimestampMixin, Base):
    """Singleton row holding profile + site configuration.

    There is only ever one row (id == SETTINGS_ID); the service upserts it.
    """

    __tablename__ = "site_settings"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=_uuid)

    # Profile
    display_name: Mapped[str] = mapped_column(String(120), default="")
    tagline: Mapped[str] = mapped_column(String(300), default="")
    location: Mapped[str] = mapped_column(String(120), default="")

    # Site config
    site_title: Mapped[str] = mapped_column(String(200), default="")
    site_description: Mapped[str] = mapped_column(Text, default="")
    open_to_work: Mapped[bool] = mapped_column(default=True)
    show_blog_count: Mapped[bool] = mapped_column(default=True)
    maintenance_mode: Mapped[bool] = mapped_column(default=False)
    maintenance_message: Mapped[str] = mapped_column(
        Text, default="We're currently updating the site. Please check back shortly."
    )

    # Uploaded resume — stored filename under the uploads dir, or None.
    resume_filename: Mapped[str | None] = mapped_column(String(300), nullable=True)


class PageView(Base):
    """Raw analytics event — one row per page view."""

    __tablename__ = "page_views"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=_uuid)
    path: Mapped[str] = mapped_column(String(500), index=True)
    referrer: Mapped[str | None] = mapped_column(String(700), nullable=True)
    country: Mapped[str | None] = mapped_column(String(80), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(String(500), nullable=True)
    session_id: Mapped[str | None] = mapped_column(String(80), index=True, nullable=True)
    duration_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, index=True)
