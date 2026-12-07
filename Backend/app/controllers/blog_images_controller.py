"""Blog image/GIF uploads for use inside markdown.

Uploaded straight to Supabase Storage — no local DB row, the returned public
URL is embedded directly in the blog's markdown content. Upload requires admin
auth. Video uploads are rejected — embed YouTube/Vimeo/direct links instead.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from app.services import storage_service
from app.services.auth_service import require_admin

router = APIRouter(prefix="/blog-images", tags=["blogs"])


@router.post("", status_code=status.HTTP_201_CREATED)
async def upload_image(
    file: UploadFile = File(...),
    _: str = Depends(require_admin),
):
    ctype = (file.content_type or "").lower()
    if ctype.startswith("video/"):
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            "Video uploads are not allowed. Embed a YouTube, Vimeo, or direct video link instead.",
        )

    data = await storage_service.read_limited(file, storage_service.MAX_IMAGE_BYTES, "Image")
    ext = storage_service.validate_image(ctype, data)
    url = storage_service.upload(data, ext, ctype, prefix="blog-content")

    return {
        "url": url,
        "content_type": ctype,
        "size_bytes": len(data),
    }
