"""Image uploads to Supabase Storage (bucket: Website_Photos).

Every image upload endpoint (experience logo/image, work image, blog image,
about photo) validates + stores through here so the type/size rules and the
Supabase client setup live in one place.
"""
from __future__ import annotations

import uuid

from fastapi import HTTPException, status
from supabase import Client, create_client

from app.config import settings as cfg

BUCKET = "Website_Photos"
MAX_IMAGE_BYTES = 2 * 1024 * 1024  # 2 MB

ALLOWED_TYPES = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/gif": "gif",
    "image/webp": "webp",
    "image/svg+xml": "svg",
    "image/avif": "avif",
}

_client: Client | None = None


def _get_client() -> Client:
    global _client
    if _client is None:
        _client = create_client(cfg.supabase_url, cfg.supabase_service_key)
    return _client


def validate_image(content_type: str | None, data: bytes) -> str:
    """Returns the file extension for `content_type`, or raises 415/413."""
    ctype = (content_type or "").lower()
    if ctype not in ALLOWED_TYPES:
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            f"Unsupported type '{content_type}'. Allowed: PNG, JPEG, GIF, WebP, SVG, AVIF.",
        )
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Image exceeds 2 MB.")
    return ALLOWED_TYPES[ctype]


def upload(data: bytes, ext: str, content_type: str, prefix: str) -> str:
    """Uploads to `{prefix}/{uuid}.{ext}` and returns the public URL."""
    path = f"{prefix}/{uuid.uuid4().hex}.{ext}"
    _get_client().storage.from_(BUCKET).upload(
        path, data, {"content-type": content_type}
    )
    return _get_client().storage.from_(BUCKET).get_public_url(path)


def delete(public_url: str | None) -> None:
    """Best-effort delete of a previously uploaded file, given its public URL."""
    if not public_url:
        return
    marker = f"/object/public/{BUCKET}/"
    idx = public_url.find(marker)
    if idx == -1:
        return
    path = public_url[idx + len(marker):]
    try:
        _get_client().storage.from_(BUCKET).remove([path])
    except Exception:  # noqa: BLE001 — best-effort cleanup, never block the request
        pass
