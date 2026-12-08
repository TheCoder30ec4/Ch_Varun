"""Image uploads, stored on the api's own `uploads` volume.

Every image upload endpoint (experience logo/image, work image, blog image,
about photo) validates + stores through here so the type/size rules live in one
place. Files land in `{upload_dir}/media/{prefix}/{uuid}.{ext}` and are served
by main.py at `{public_api_url}/media/...`.
"""
from __future__ import annotations

import re
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status

from app.config import settings as cfg

MAX_IMAGE_BYTES = 2 * 1024 * 1024  # 2 MB

ALLOWED_TYPES = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/gif": "gif",
    "image/webp": "webp",
    "image/avif": "avif",
}

_PREFIX = re.compile(r"^[a-z0-9-]+$")


def media_dir() -> Path:
    d = Path(cfg.upload_dir) / "media"
    d.mkdir(parents=True, exist_ok=True)
    return d


def _url_prefix() -> str:
    return cfg.public_api_url.rstrip("/") + "/media/"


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
    """Saves to `media/{prefix}/{uuid}.{ext}` and returns its public URL."""
    if not _PREFIX.match(prefix):
        raise ValueError(f"bad upload prefix {prefix!r}")
    folder = media_dir() / prefix
    folder.mkdir(exist_ok=True)
    name = f"{uuid.uuid4().hex}.{ext}"
    (folder / name).write_bytes(data)
    return f"{_url_prefix()}{prefix}/{name}"


def delete(public_url: str | None) -> None:
    """Best-effort delete of a file this service stored. Other URLs (old Supabase
    links, external images) are left alone."""
    if not public_url or not public_url.startswith(_url_prefix()):
        return
    rel = public_url[len(_url_prefix()):]
    root = media_dir().resolve()
    path = (root / rel).resolve()
    if path.is_relative_to(root) and path.is_file():
        path.unlink(missing_ok=True)
