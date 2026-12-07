"""Experience endpoints. Reads public; writes require admin JWT."""
from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.database.core import get_db
from app.models.tables import Experience
from app.schemas.content import ExperienceCreate, ExperienceOut, ExperienceUpdate
from app.services import content_service, storage_service
from app.services.auth_service import require_admin

router = APIRouter(prefix="/experiences", tags=["experiences"])


async def _upload_field(
    field: str, exp_id: uuid.UUID, file: UploadFile, db: Session
) -> Experience:
    data = await storage_service.read_limited(file, storage_service.MAX_IMAGE_BYTES, "Image")
    ext = storage_service.validate_image(file.content_type, data)
    try:
        exp = content_service.get_by_id(db, Experience, exp_id)
    except content_service.NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Experience not found")
    old = getattr(exp, field)
    url = storage_service.upload(data, ext, file.content_type, prefix=f"experience-{field}")
    exp = content_service.update(db, Experience, exp_id, {field: url})
    storage_service.delete(old)
    return exp


@router.get("", response_model=list[ExperienceOut])
def list_experiences(db: Session = Depends(get_db)):
    return content_service.list_all(
        db, Experience, Experience.sort_order, Experience.created_at.desc()
    )


@router.get("/{slug}", response_model=ExperienceOut)
def get_experience(slug: str, db: Session = Depends(get_db)):
    try:
        return content_service.get_by_slug(db, Experience, slug)
    except content_service.NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Experience not found")


@router.post("", response_model=ExperienceOut, status_code=status.HTTP_201_CREATED)
def create_experience(
    body: ExperienceCreate, db: Session = Depends(get_db), _: str = Depends(require_admin)
):
    try:
        return content_service.create(
            db, Experience, body.model_dump(mode="json"),
        )
    except content_service.SlugConflictError:
        raise HTTPException(status.HTTP_409_CONFLICT, "slug already exists")


@router.put("/{exp_id}", response_model=ExperienceOut)
def update_experience(
    exp_id: uuid.UUID, body: ExperienceUpdate,
    db: Session = Depends(get_db), _: str = Depends(require_admin),
):
    try:
        return content_service.update(
            db, Experience, exp_id, body.model_dump(mode="json", exclude_unset=True),
        )
    except content_service.NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Experience not found")
    except content_service.SlugConflictError:
        raise HTTPException(status.HTTP_409_CONFLICT, "slug already exists")


@router.delete("/{exp_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_experience(
    exp_id: uuid.UUID, db: Session = Depends(get_db), _: str = Depends(require_admin)
):
    try:
        content_service.delete(db, Experience, exp_id)
    except content_service.NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Experience not found")


@router.post("/{exp_id}/logo", response_model=ExperienceOut)
async def upload_logo(
    exp_id: uuid.UUID, file: UploadFile = File(...),
    db: Session = Depends(get_db), _: str = Depends(require_admin),
):
    return await _upload_field("logo", exp_id, file, db)


@router.post("/{exp_id}/image", response_model=ExperienceOut)
async def upload_image(
    exp_id: uuid.UUID, file: UploadFile = File(...),
    db: Session = Depends(get_db), _: str = Depends(require_admin),
):
    return await _upload_field("image", exp_id, file, db)
