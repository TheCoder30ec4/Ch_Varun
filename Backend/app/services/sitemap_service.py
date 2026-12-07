"""Build sitemap XML strings from live content and ping IndexNow.

Nothing is written to disk; endpoints render these strings on request.
"""
from __future__ import annotations

import logging
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from xml.sax.saxutils import escape

from sqlalchemy.orm import Session

from app.config import settings as cfg
from app.models.tables import Blog, Experience

log = logging.getLogger(__name__)

# Static pages that always exist on the site.
STATIC_PAGES = [
    ("/", "1.0", "weekly"),
    ("/about", "0.9", "monthly"),
    ("/experience", "0.9", "monthly"),
    ("/works", "0.9", "weekly"),
    ("/blogs", "0.9", "weekly"),
    ("/contact", "0.7", "monthly"),
]


def _url_block(loc: str, lastmod: str, changefreq: str, priority: str) -> str:
    return (
        "  <url>\n"
        f"    <loc>{escape(loc)}</loc>\n"
        f"    <lastmod>{lastmod}</lastmod>\n"
        f"    <changefreq>{changefreq}</changefreq>\n"
        f"    <priority>{priority}</priority>\n"
        "  </url>"
    )


def _urlset(blocks: list[str]) -> str:
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n\n'
        + "\n".join(blocks)
        + "\n\n</urlset>\n"
    )


def _today() -> str:
    return datetime.now(timezone.utc).date().isoformat()


def _lastmod(dt: datetime | None) -> str:
    return dt.date().isoformat() if dt else _today()


SECTIONS = ("pages", "blogs", "experience")


def _blocks(db: Session, name: str) -> list[str]:
    """URL blocks for one sitemap section, rendered from live content."""
    base = cfg.site_url.rstrip("/")
    today = _today()

    if name == "pages":
        # Static pages (works render under /works on one page).
        return [_url_block(f"{base}{p}", today, freq, pr) for p, pr, freq in STATIC_PAGES]

    if name == "blogs":
        blogs = [b for b in db.query(Blog).all() if b.published]
        return [
            _url_block(f"{base}/blog/{b.slug}", _lastmod(b.updated_at), "monthly", "0.8")
            for b in blogs
        ] or [_url_block(f"{base}/blogs", today, "weekly", "0.8")]

    if name == "experience":
        exps = db.query(Experience).all()
        return [
            _url_block(f"{base}/experience/{e.slug}", _lastmod(e.updated_at), "monthly", "0.7")
            for e in exps
        ] or [_url_block(f"{base}/about", today, "monthly", "0.7")]

    raise KeyError(name)


def render_section(db: Session, name: str) -> str:
    """Full <urlset> XML for one section. Raises KeyError if unknown."""
    return _urlset(_blocks(db, name))


def render_index() -> str:
    """The <sitemapindex> XML pointing at each section."""
    base = cfg.site_url.rstrip("/")
    today = _today()
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n\n'
        + "\n".join(
            f"  <sitemap>\n    <loc>{base}/sitemaps/{name}.xml</loc>\n    "
            f"<lastmod>{today}</lastmod>\n  </sitemap>"
            for name in SECTIONS
        )
        + "\n\n</sitemapindex>\n"
    )


def ping_indexnow() -> str:
    """Notify IndexNow of content changes. Returns "sent" or "skipped" (no key / failed)."""
    key = cfg.indexnow_key
    if not key:
        return "skipped"
    base = cfg.site_url.rstrip("/")
    url = (
        f"https://api.indexnow.org/indexnow?url={urllib.parse.quote(base + '/', safe='')}"
        f"&key={urllib.parse.quote(key)}&keyLocation={urllib.parse.quote(base + '/' + key + '.txt', safe='')}"
    )
    try:
        with urllib.request.urlopen(url, timeout=8):
            return "sent"
    except Exception:  # noqa: BLE001 - best-effort ping
        log.exception("IndexNow ping failed")
        return "skipped"
