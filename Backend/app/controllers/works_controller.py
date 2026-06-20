"""Works endpoints. Reads public; writes require admin JWT."""
from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database.core import get_db
from app.models.tables import Work
from app.schemas.content import WorkCreate, WorkOut, WorkUpdate
from app.services import content_service
from app.services.auth_service import require_admin
from app.services.content_text import work_text

router = APIRouter(prefix="/works", tags=["works"])
SOURCE = "work"


@router.get("", response_model=list[WorkOut])
def list_works(db: Session = Depends(get_db)):
    return content_service.list_all(db, Work, Work.sort_order, Work.created_at.desc())


@router.get("/{slug}", response_model=WorkOut)
def get_work(slug: str, db: Session = Depends(get_db)):
    try:
        return content_service.get_by_slug(db, Work, slug)
    except content_service.NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Work not found")


@router.post("", response_model=WorkOut, status_code=status.HTTP_201_CREATED)
def create_work(body: WorkCreate, db: Session = Depends(get_db), _: str = Depends(require_admin)):
    try:
        return content_service.create(
            db, Work, body.model_dump(mode="json"), source_type=SOURCE, text_fn=work_text
        )
    except content_service.SlugConflictError:
        raise HTTPException(status.HTTP_409_CONFLICT, "slug already exists")


@router.put("/{work_id}", response_model=WorkOut)
def update_work(
    work_id: uuid.UUID, body: WorkUpdate,
    db: Session = Depends(get_db), _: str = Depends(require_admin),
):
    try:
        return content_service.update(
            db, Work, work_id, body.model_dump(mode="json", exclude_unset=True),
            source_type=SOURCE, text_fn=work_text,
        )
    except content_service.NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Work not found")
    except content_service.SlugConflictError:
        raise HTTPException(status.HTTP_409_CONFLICT, "slug already exists")


@router.delete("/{work_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_work(work_id: uuid.UUID, db: Session = Depends(get_db), _: str = Depends(require_admin)):
    try:
        content_service.delete(db, Work, work_id, source_type=SOURCE)
    except content_service.NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Work not found")
