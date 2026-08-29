"""Tell the Cloudflare Worker to re-pull the snapshot after a content change.

Without this the public site serves the cached copy until the nightly cron
runs, so an admin edit could take a day to appear. Best-effort by design: a
failed ping must never fail the write that triggered it — the cron is still
there as a backstop.
"""
from __future__ import annotations

import json
import urllib.error
import urllib.request

from app.config import settings as cfg

_TIMEOUT_S = 90  # the Worker re-fetches from Render, which may be cold-starting


def refresh() -> dict:
    """Ask the Worker to refresh its cache. Returns a short status dict."""
    if not cfg.cache_worker_url or not cfg.cache_refresh_secret:
        return {"ok": False, "skipped": "cache worker not configured"}

    url = cfg.cache_worker_url.rstrip("/") + "/refresh"
    req = urllib.request.Request(
        url,
        method="POST",
        headers={
            "Authorization": f"Bearer {cfg.cache_refresh_secret}",
            # Cloudflare's edge blocks urllib's default UA with a 403 before
            # the Worker ever runs, so identify ourselves explicitly.
            "User-Agent": "ch-varun-backend/1.0",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=_TIMEOUT_S) as res:
            return {"ok": True, **json.loads(res.read() or b"{}")}
    except (urllib.error.URLError, OSError, ValueError) as exc:
        return {"ok": False, "error": str(exc)}
