"""Business logic for content CRUD (experience / work / blog)."""
from __future__ import annotations

import uuid
from typing import TypeVar

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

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
) -> T:
    obj = model(**data)
    db.add(obj)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise SlugConflictError
    db.commit()
    db.refresh(obj)
    return obj


def update(
    db: Session,
    model: type[T],
    obj_id: uuid.UUID,
    data: dict,
) -> T:
    obj = get_by_id(db, model, obj_id)
    for field, value in data.items():
        setattr(obj, field, value)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise SlugConflictError
    db.commit()
    db.refresh(obj)
    return obj


def delete(db: Session, model: type[T], obj_id: uuid.UUID) -> None:
    obj = get_by_id(db, model, obj_id)
    db.delete(obj)
    db.commit()
