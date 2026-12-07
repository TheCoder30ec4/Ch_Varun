"""Image uploads to Supabase Storage (bucket: Website_Photos).

Every image upload endpoint (experience logo/image, work image, blog image,
about photo) validates + stores through here so the type/size rules and the
Supabase client setup live in one place.
"""
from __future__ import annotations

import uuid

from fastapi import HTTPException, UploadFile, status
from supabase import Client, create_client

from app.config import settings as cfg

BUCKET = "Website_Photos"
MAX_IMAGE_BYTES = 2 * 1024 * 1024  # 2 MB

ALLOWED_TYPES = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/gif": "gif",
    "image/webp": "webp",
    "image/avif": "avif",
}

_client: Client | None = None


def _get_client() -> Client:
    global _client
    if _client is None:
        _client = create_client(cfg.supabase_url, cfg.supabase_service_key)
    return _client


async def read_limited(file: UploadFile, max_bytes: int, what: str = "File") -> bytes:
    """Read an upload in chunks, stopping as soon as it exceeds `max_bytes` (413)."""
    buf = bytearray()
    while chunk := await file.read(64 * 1024):
        buf += chunk
        if len(buf) > max_bytes:
            raise HTTPException(
                status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                f"{what} exceeds {max_bytes // (1024 * 1024)} MB.",
            )
    return bytes(buf)


def sniff_image(data: bytes) -> str | None:
    """Content type from magic bytes, or None if not a supported image."""
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data[4:8] == b"ftyp" and data[8:12] in (b"avif", b"avis"):
        return "image/avif"
    return None


def validate_image(content_type: str | None, data: bytes) -> str:
    """Returns the file extension for `content_type`, or raises 415/413.

    The declared type is only a hint: the bytes must actually be that image.
    """
    ctype = (content_type or "").lower()
    if ctype not in ALLOWED_TYPES:
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            f"Unsupported type '{content_type}'. Allowed: PNG, JPEG, GIF, WebP, AVIF.",
        )
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Image exceeds 2 MB.")
    if sniff_image(data) != ctype:
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "File content does not match its declared image type."
        )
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
