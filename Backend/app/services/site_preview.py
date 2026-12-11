"""Use a screenshot of a project's landing page as its preview image.

A third-party screenshot service renders the page (Microlink, falling back to
thum.io); the image is downloaded once and stored with the other media, so
visitors never contact the service. Runs on a daemon thread because a render
takes seconds. Links must be public http(s) URLs.
"""
from __future__ import annotations

import ipaddress
import logging
import socket
import threading
import uuid
from functools import lru_cache
from urllib.parse import quote, urlsplit

import httpx

from app.config import settings
from app.database.core import SessionLocal
from app.models.tables import Work
from app.services import cache_service, content_service, storage_service

log = logging.getLogger(__name__)

PREFIX = "work-previews"  # images in this folder were made here and may be replaced
WIDTH, HEIGHT = 1280, 960  # 4:3, the shape of the preview box on the Works page
TIMEOUT = httpx.Timeout(60.0, connect=10.0)
_lock = threading.Lock()  # one capture at a time; the free tiers are rate-limited


class UnsafeUrl(ValueError):
    pass


@lru_cache(maxsize=256)
def _host_is_public(host: str) -> bool:
    try:
        infos = socket.getaddrinfo(host, None)
    except OSError:
        return False
    return bool(infos) and all(ipaddress.ip_address(i[4][0]).is_global for i in infos)


def check_url(url: str) -> str:
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise UnsafeUrl("Only http(s) links can be previewed")
    if not _host_is_public(parts.hostname):
        raise UnsafeUrl(f"{parts.hostname} is not a public address")
    return url


def _download_image(client: httpx.Client, url: str) -> bytes:
    check_url(url)
    with client.stream("GET", url) as r:
        r.raise_for_status()
        buf = bytearray()
        for chunk in r.iter_bytes():
            buf += chunk
            if len(buf) > storage_service.MAX_IMAGE_BYTES:
                raise ValueError("Screenshot is larger than 2 MB")
    if storage_service.sniff_image(bytes(buf)) is None:
        raise ValueError("Screenshot service did not return an image")
    return bytes(buf)


def _microlink(client: httpx.Client, url: str) -> bytes:
    params = {
        "url": url, "screenshot": "true", "meta": "false",
        "viewport.width": WIDTH, "viewport.height": HEIGHT, "viewport.deviceScaleFactor": 1,
        "screenshot.type": "jpeg", "waitUntil": "networkidle0",
    }
    r = client.get("https://api.microlink.io/", params=params)
    r.raise_for_status()
    shot = ((r.json().get("data") or {}).get("screenshot") or {}).get("url")
    if not shot:
        raise ValueError("Microlink returned no screenshot")
    return _download_image(client, shot)


def _thum(client: httpx.Client, url: str) -> bytes:
    return _download_image(client, f"https://image.thum.io/get/width/{WIDTH}/crop/{HEIGHT}/noanimate/{quote(url, safe=':/?&=%#')}")


def capture(url: str) -> bytes:
    """Landing-page screenshot of `url` (first screen, 1280x960)."""
    check_url(url)
    with _lock, httpx.Client(timeout=TIMEOUT, follow_redirects=True, headers={"User-Agent": "ch-varun.xyz preview"}) as client:
        errors = []
        for service in (_microlink, _thum):
            try:
                return service(client, url)
            except Exception as exc:  # noqa: BLE001 - try the next service
                errors.append(f"{service.__name__[1:]}: {exc}")
        raise ValueError("; ".join(errors))


def refresh(work_id: uuid.UUID, force: bool = False) -> str | None:
    """Capture a new preview for one project. Returns the new image URL, or None if skipped.

    Without `force`, only projects with a link and no image, or with an older
    auto-made preview, are captured; an image you uploaded is never replaced.
    """
    with SessionLocal() as db:
        work = db.get(Work, work_id)
        if work is None or not work.link:
            return None
        auto = bool(work.image) and f"/{PREFIX}/" in work.image
        if work.image and not auto and not force:
            return None
        link, old = work.link, work.image
    data = capture(link)
    ctype = storage_service.sniff_image(data)
    url = storage_service.upload(data, storage_service.ALLOWED_TYPES[ctype], ctype, prefix=PREFIX)
    with SessionLocal() as db:
        content_service.update(db, Work, work_id, {"image": url})
    storage_service.delete(old)  # only removes files this server stored
    cache_service.refresh()
    return url


def _run(work_id: uuid.UUID, force: bool) -> None:
    try:
        refresh(work_id, force)
    except Exception:  # noqa: BLE001 - a broken site must not break saving the project
        log.exception("landing-page preview failed for work %s", work_id)


def schedule(work_id: uuid.UUID, force: bool = False) -> None:
    if settings.site_previews:
        threading.Thread(target=_run, args=(work_id, force), daemon=True).start()


def backfill() -> None:
    """At boot: capture previews for projects that have a link but no image."""
    if not settings.site_previews:
        return
    with SessionLocal() as db:
        ids = [w.id for w in db.query(Work).filter(Work.link.isnot(None), Work.link != "", Work.image.is_(None))]
    for wid in ids:
        schedule(wid)
