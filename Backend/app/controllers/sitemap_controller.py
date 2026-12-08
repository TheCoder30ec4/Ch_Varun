"""Dynamic sitemaps rendered from the DB, plus the IndexNow key file."""
from __future__ import annotations

import hmac

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.config import settings
from app.database.core import get_db
from app.services import sitemap_service

router = APIRouter(tags=["sitemap"])

_XML = "application/xml; charset=utf-8"
_CACHE = {"Cache-Control": "public, max-age=3600"}


@router.get("/sitemap.xml")
def sitemap_index(db: Session = Depends(get_db)):
    return Response(sitemap_service.render_index(db), media_type=_XML, headers=_CACHE)


@router.get("/sitemaps/{name}.xml")
def sitemap_section(name: str, db: Session = Depends(get_db)):
    try:
        body = sitemap_service.render_section(db, name)
    except KeyError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Unknown sitemap")
    return Response(body, media_type=_XML, headers=_CACHE)


@router.get("/{key}.txt", include_in_schema=False)
def indexnow_key_file(key: str):
    expected = settings.indexnow_key
    if not expected or not hmac.compare_digest(key.encode(), expected.encode()):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    return Response(expected, media_type="text/plain; charset=utf-8")
