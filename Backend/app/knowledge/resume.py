"""Uploaded resume PDF -> text."""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from pathlib import Path

from pypdf import PdfReader
from sqlalchemy import select

from app.config import settings
from app.models.tables import SiteSettings

log = logging.getLogger(__name__)


def resume_path(db) -> Path | None:
    filename = db.scalar(select(SiteSettings.resume_filename).limit(1))
    if not filename:
        return None
    path = Path(settings.upload_dir) / Path(filename).name  # never follow client-supplied dirs
    return path if path.is_file() else None


def resume_mtime(path: Path) -> datetime:
    return datetime.fromtimestamp(path.stat().st_mtime, tz=timezone.utc)


def resume_text(db) -> str | None:
    path = resume_path(db)
    if path is None:
        return None
    try:
        text = "\n".join((page.extract_text() or "") for page in PdfReader(path).pages).strip()
    except Exception:  # noqa: BLE001 — a corrupt upload must not break the agent
        log.exception("could not read resume %s", path)
        return None
    return text or None
