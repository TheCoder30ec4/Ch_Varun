"""Site/profile settings + resume upload.

Reads are public. Writes require admin JWT *and* a fresh TOTP code (step-up),
sent in the `X-TOTP-Code` header, because these changes are visible on the
public site.
"""
from __future__ import annotations

import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request, UploadFile, File, status
from fastapi import Response
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.config import settings as cfg
from app.database.core import get_db
from app.schemas.settings import SettingsOut, SettingsUpdate
from app.services import analytics_service, llms_service, settings_service, sitemap_service, storage_service
from app.services.auth_service import require_admin_with_totp

router = APIRouter(prefix="/settings", tags=["settings"])

ALLOWED_RESUME_TYPES = {"application/pdf"}
MAX_RESUME_BYTES = 10 * 1024 * 1024  # 10 MB


def _upload_dir() -> Path:
    d = Path(cfg.upload_dir)
    d.mkdir(parents=True, exist_ok=True)
    return d


@router.get("", response_model=SettingsOut)
def get_settings(db: Session = Depends(get_db)):
    return settings_service.to_out(settings_service.get_settings(db))


@router.put("", response_model=SettingsOut)
def update_settings(
    body: SettingsUpdate,
    db: Session = Depends(get_db),
    _: str = Depends(require_admin_with_totp),
):
    row = settings_service.update_settings(db, body.model_dump(exclude_unset=True))
    return settings_service.to_out(row)


@router.post("/resume", response_model=SettingsOut)
async def upload_resume(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _: str = Depends(require_admin_with_totp),
):
    if file.content_type not in ALLOWED_RESUME_TYPES:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Resume must be a PDF.")
    data = await storage_service.read_limited(file, MAX_RESUME_BYTES, "Resume")
    if not data.startswith(b"%PDF-"):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Resume must be a PDF.")

    old_name = settings_service.get_settings(db).resume_filename
    filename = f"resume-{uuid.uuid4().hex}.pdf"
    new_path = _upload_dir() / filename
    new_path.write_bytes(data)
    try:
        row = settings_service.update_settings(db, {"resume_filename": filename})
    except Exception:
        new_path.unlink(missing_ok=True)
        raise
    # Only after the DB points at the new file is the old one safe to remove.
    if old_name and old_name != filename:
        (_upload_dir() / old_name).unlink(missing_ok=True)
    return settings_service.to_out(row)


@router.get("/resume/file")
def get_resume(request: Request, db: Session = Depends(get_db)):
    row = settings_service.get_settings(db)
    if not row.resume_filename:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No resume uploaded.")
    path = _upload_dir() / row.resume_filename
    if not path.exists():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Resume file missing.")

    # ponytail: reuse page_views with a sentinel path instead of a downloads
    # table -- the dashboard already aggregates this. Split it out if download
    # tracking ever needs its own columns.
    analytics_service.record_download(db, request)
    return FileResponse(path, media_type="application/pdf", filename="Ch-Varun-Resume.pdf")


@router.delete("/resume", response_model=SettingsOut)
def delete_resume(
    db: Session = Depends(get_db),
    _: str = Depends(require_admin_with_totp),
):
    row = settings_service.get_settings(db)
    if row.resume_filename:
        old_name = row.resume_filename
        row = settings_service.update_settings(db, {"resume_filename": None})
        (_upload_dir() / old_name).unlink(missing_ok=True)
    return settings_service.to_out(row)


@router.post("/sitemap/regenerate")
def regenerate_sitemap(
    db: Session = Depends(get_db),
    _: str = Depends(require_admin_with_totp),
):
    """Ping IndexNow (sitemaps are rendered on request, nothing to rebuild)."""
    return {"indexnow": sitemap_service.ping_indexnow()}


@router.get("/llms.txt")
def serve_llms_txt(db: Session = Depends(get_db)):
    """Serve llms.txt (llmstxt.org) rendered from live content for AI crawlers."""
    return Response(
        content=llms_service.render(db),
        media_type="text/plain; charset=utf-8",
    )


@router.get("/sitemap.xml")
def serve_sitemap_index(db: Session = Depends(get_db)):
    """Serve the sitemap index generated from live content.

    The generator also writes into the frontend's `public/` dir, but those
    files only reach visitors on the next build+deploy. Serving here means a
    regenerate takes effect immediately for crawlers pointed at the API.
    """
    return Response(
        content=sitemap_service.render_index(),
        media_type="application/xml",
    )


@router.get("/sitemap/{name}.xml")
def serve_sitemap_section(name: str, db: Session = Depends(get_db)):
    """Serve one section (pages / blogs / experience) rendered from the DB."""
    try:
        return Response(
            content=sitemap_service.render_section(db, name),
            media_type="application/xml",
        )
    except KeyError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Unknown sitemap section")
