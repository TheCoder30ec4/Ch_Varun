"""Works endpoints. Reads public; writes require admin JWT."""
from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.database.core import get_db
from app.models.tables import Work
from app.schemas.content import WorkCreate, WorkOut, WorkUpdate
from app.services import content_service, site_preview, storage_service
from app.services.auth_service import require_admin

router = APIRouter(prefix="/works", tags=["works"])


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
        work = content_service.create(db, Work, body.model_dump(mode="json"))
    except content_service.SlugConflictError:
        raise HTTPException(status.HTTP_409_CONFLICT, "slug already exists")
    if work.link and not work.image:
        site_preview.schedule(work.id)
    return work


@router.put("/{work_id}", response_model=WorkOut)
def update_work(
    work_id: uuid.UUID, body: WorkUpdate,
    db: Session = Depends(get_db), _: str = Depends(require_admin),
):
    changes = body.model_dump(mode="json", exclude_unset=True)
    try:
        before = content_service.get_by_id(db, Work, work_id).link
        work = content_service.update(db, Work, work_id, changes)
    except content_service.NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Work not found")
    except content_service.SlugConflictError:
        raise HTTPException(status.HTTP_409_CONFLICT, "slug already exists")
    if work.link and work.link != before:
        site_preview.schedule(work.id)  # replaces only an auto-made preview, never an upload
    return work


@router.post("/{work_id}/preview", response_model=WorkOut)
def refresh_preview(work_id: uuid.UUID, db: Session = Depends(get_db), _: str = Depends(require_admin)):
    """Screenshot the project's landing page now and use it as the image (replaces any image)."""
    try:
        work = content_service.get_by_id(db, Work, work_id)
    except content_service.NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Work not found")
    if not work.link:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Add a link to the project first")
    try:
        site_preview.check_url(work.link)
        site_preview.refresh(work_id, force=True)
    except site_preview.UnsafeUrl as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc))
    except Exception:  # noqa: BLE001
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Could not capture the page. Try again in a minute.")
    db.expire_all()
    return content_service.get_by_id(db, Work, work_id)


@router.delete("/{work_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_work(work_id: uuid.UUID, db: Session = Depends(get_db), _: str = Depends(require_admin)):
    try:
        content_service.delete(db, Work, work_id)
    except content_service.NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Work not found")


@router.post("/{work_id}/image", response_model=WorkOut)
async def upload_image(
    work_id: uuid.UUID, file: UploadFile = File(...),
    db: Session = Depends(get_db), _: str = Depends(require_admin),
):
    data = await storage_service.read_limited(file, storage_service.MAX_IMAGE_BYTES, "Image")
    ext = storage_service.validate_image(file.content_type, data)
    try:
        work = content_service.get_by_id(db, Work, work_id)
    except content_service.NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Work not found")
    old = work.image
    url = storage_service.upload(data, ext, file.content_type, prefix="work-images")
    work = content_service.update(db, Work, work_id, {"image": url})
    storage_service.delete(old)
    return work
