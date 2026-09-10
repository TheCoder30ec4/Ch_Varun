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
from app.services import analytics_service, llms_service, settings_service, sitemap_service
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
    data = await file.read()
    if len(data) > MAX_RESUME_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Resume exceeds 10 MB.")

    row = settings_service.get_settings(db)
    # Remove the previous file if present.
    if row.resume_filename:
        old = _upload_dir() / row.resume_filename
        if old.exists():
            old.unlink()

    filename = f"resume-{uuid.uuid4().hex}.pdf"
    (_upload_dir() / filename).write_bytes(data)
    row = settings_service.update_settings(db, {"resume_filename": filename})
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
        path = _upload_dir() / row.resume_filename
        if path.exists():
            path.unlink()
        row = settings_service.update_settings(db, {"resume_filename": None})
    return settings_service.to_out(row)


@router.post("/sitemap/regenerate")
def regenerate_sitemap(
    db: Session = Depends(get_db),
    _: str = Depends(require_admin_with_totp),
):
    """Rebuild sitemap.xml + llms.txt from live content, and ping search engines."""
    summary = sitemap_service.generate(db)
    pings = sitemap_service.ping_search_engines()
    llms = llms_service.generate(db)
    return {"sitemap": summary, "pings": pings, "llms": llms}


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
