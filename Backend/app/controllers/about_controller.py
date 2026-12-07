"""About-me endpoint (content + photo). Reads public; writes require admin JWT."""
from __future__ import annotations

from fastapi import APIRouter, Depends, File, UploadFile, status
from sqlalchemy.orm import Session

from app.database.core import get_db
from app.schemas.about import AboutOut, AboutUpdate
from app.services import about_service, storage_service
from app.services.auth_service import require_admin

router = APIRouter(prefix="/about", tags=["about"])


@router.get("", response_model=AboutOut)
def get_about(db: Session = Depends(get_db)):
    return about_service.get_about(db)


@router.put("", response_model=AboutOut)
def update_about(
    body: AboutUpdate, db: Session = Depends(get_db), _: str = Depends(require_admin)
):
    return about_service.update_about(db, body.model_dump(exclude_unset=True))


@router.post("/photo", response_model=AboutOut, status_code=status.HTTP_200_OK)
async def upload_photo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _: str = Depends(require_admin),
):
    data = await storage_service.read_limited(file, storage_service.MAX_IMAGE_BYTES, "Image")
    ext = storage_service.validate_image(file.content_type, data)

    row = about_service.get_about(db)
    old_photo = row.photo

    url = storage_service.upload(data, ext, file.content_type, prefix="about")
    row = about_service.update_about(db, {"photo": url})
    storage_service.delete(old_photo)
    return row
