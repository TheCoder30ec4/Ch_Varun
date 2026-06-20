"""Business logic for content CRUD (experience / work / blog).

Generic over the three content models so the controllers stay thin. Each create
and update re-embeds the row into pgvector; each delete removes its vectors.
The owning controller decides which model + text-builder to pass in.
"""
from __future__ import annotations

import uuid
from typing import Callable, TypeVar

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.services.embedding_service import delete_embeddings, sync_embeddings

T = TypeVar("T")


class SlugConflictError(Exception):
    """Raised when a create/update would duplicate a unique slug."""


class NotFoundError(Exception):
    """Raised when a row id does not exist."""


def list_all(db: Session, model: type[T], *order_by) -> list[T]:
    return list(db.scalars(select(model).order_by(*order_by)).all())


def get_by_slug(db: Session, model: type[T], slug: str) -> T:
    obj = db.scalar(select(model).where(model.slug == slug))  # type: ignore[attr-defined]
    if obj is None:
        raise NotFoundError
    return obj


def get_by_id(db: Session, model: type[T], obj_id: uuid.UUID) -> T:
    obj = db.get(model, obj_id)
    if obj is None:
        raise NotFoundError
    return obj


def create(
    db: Session,
    model: type[T],
    data: dict,
    *,
    source_type: str,
    text_fn: Callable[[T], str],
) -> T:
    obj = model(**data)
    db.add(obj)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise SlugConflictError
    sync_embeddings(db, source_type=source_type, source_id=obj.id, text=text_fn(obj))  # type: ignore[attr-defined]
    db.commit()
    db.refresh(obj)
    return obj


def update(
    db: Session,
    model: type[T],
    obj_id: uuid.UUID,
    data: dict,
    *,
    source_type: str,
    text_fn: Callable[[T], str],
) -> T:
    obj = get_by_id(db, model, obj_id)
    for field, value in data.items():
        setattr(obj, field, value)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise SlugConflictError
    sync_embeddings(db, source_type=source_type, source_id=obj.id, text=text_fn(obj))  # type: ignore[attr-defined]
    db.commit()
    db.refresh(obj)
    return obj


def delete(db: Session, model: type[T], obj_id: uuid.UUID, *, source_type: str) -> None:
    obj = get_by_id(db, model, obj_id)
    delete_embeddings(db, source_type=source_type, source_id=obj.id)  # type: ignore[attr-defined]
    db.delete(obj)
    db.commit()
