"""Blog image/GIF uploads for use inside markdown.

Bytes are stored on disk (upload_dir/blog-images); a BlogImage row keeps the
metadata. Upload requires admin auth; serving is public so images render on the
public blog. Video uploads are rejected — embed YouTube/Vimeo/direct links in
the markdown instead.
"""
from __future__ import annotations

import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.config import settings as cfg
from app.database.core import get_db
from app.models.tables import BlogImage
from app.services.auth_service import require_admin

router = APIRouter(prefix="/blog-images", tags=["blogs"])

# Only still images / GIFs. Explicitly no video.
ALLOWED_TYPES = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/gif": ".gif",
    "image/webp": ".webp",
    "image/svg+xml": ".svg",
    "image/avif": ".avif",
}
MAX_IMAGE_BYTES = 8 * 1024 * 1024  # 8 MB


def _dir() -> Path:
    d = Path(cfg.upload_dir) / "blog-images"
    d.mkdir(parents=True, exist_ok=True)
    return d


@router.post("", status_code=status.HTTP_201_CREATED)
async def upload_image(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _: str = Depends(require_admin),
):
    ctype = (file.content_type or "").lower()
    if ctype.startswith("video/"):
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            "Video uploads are not allowed. Embed a YouTube, Vimeo, or direct video link instead.",
        )
    if ctype not in ALLOWED_TYPES:
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            f"Unsupported type '{file.content_type}'. Allowed: PNG, JPEG, GIF, WebP, SVG, AVIF.",
        )

    data = await file.read()
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Image exceeds 8 MB.")

    image_id = uuid.uuid4()
    ext = ALLOWED_TYPES[ctype]
    filename = f"{image_id.hex}{ext}"
    (_dir() / filename).write_bytes(data)

    row = BlogImage(
        id=image_id,
        filename=filename,
        original_name=file.filename,
        content_type=ctype,
        size_bytes=len(data),
    )
    db.add(row)
    db.commit()

    # The generated URL the editor inserts into the markdown.
    return {
        "id": str(image_id),
        "url": f"/blog-images/{image_id}",
        "content_type": ctype,
        "size_bytes": len(data),
    }


@router.get("/{image_id}")
def get_image(image_id: uuid.UUID, db: Session = Depends(get_db)):
    row = db.get(BlogImage, image_id)
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Image not found")
    path = _dir() / row.filename
    if not path.exists():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Image file missing")
    return FileResponse(path, media_type=row.content_type)


@router.delete("/{image_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_image(image_id: uuid.UUID, db: Session = Depends(get_db), _: str = Depends(require_admin)):
    row = db.get(BlogImage, image_id)
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Image not found")
    path = _dir() / row.filename
    if path.exists():
        path.unlink()
    db.delete(row)
    db.commit()
