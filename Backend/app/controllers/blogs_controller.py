"""Blogs endpoints. Reads public; writes require admin JWT."""
from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.core import get_db
from app.models.tables import Blog
from app.schemas.content import BlogCreate, BlogOut, BlogUpdate
from app.services import content_service
from app.services.auth_service import require_admin
from app.services.content_text import blog_text

router = APIRouter(prefix="/blogs", tags=["blogs"])
SOURCE = "blog"


@router.get("", response_model=list[BlogOut])
def list_blogs(
    include_drafts: bool = Query(False, description="Include unpublished posts"),
    db: Session = Depends(get_db),
):
    stmt = select(Blog).order_by(Blog.date_published.desc().nullslast(), Blog.created_at.desc())
    if not include_drafts:
        stmt = stmt.where(Blog.published.is_(True))
    return list(db.scalars(stmt).all())


@router.get("/{slug}", response_model=BlogOut)
def get_blog(slug: str, db: Session = Depends(get_db)):
    try:
        return content_service.get_by_slug(db, Blog, slug)
    except content_service.NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Blog not found")


@router.post("", response_model=BlogOut, status_code=status.HTTP_201_CREATED)
def create_blog(body: BlogCreate, db: Session = Depends(get_db), _: str = Depends(require_admin)):
    try:
        return content_service.create(
            db, Blog, body.model_dump(mode="json"), source_type=SOURCE, text_fn=blog_text
        )
    except content_service.SlugConflictError:
        raise HTTPException(status.HTTP_409_CONFLICT, "slug already exists")


@router.put("/{blog_id}", response_model=BlogOut)
def update_blog(
    blog_id: uuid.UUID, body: BlogUpdate,
    db: Session = Depends(get_db), _: str = Depends(require_admin),
):
    try:
        return content_service.update(
            db, Blog, blog_id, body.model_dump(mode="json", exclude_unset=True),
            source_type=SOURCE, text_fn=blog_text,
        )
    except content_service.NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Blog not found")
    except content_service.SlugConflictError:
        raise HTTPException(status.HTTP_409_CONFLICT, "slug already exists")


@router.delete("/{blog_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_blog(blog_id: uuid.UUID, db: Session = Depends(get_db), _: str = Depends(require_admin)):
    try:
        content_service.delete(db, Blog, blog_id, source_type=SOURCE)
    except content_service.NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Blog not found")
