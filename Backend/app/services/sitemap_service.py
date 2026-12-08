"""Build sitemap XML strings from live content and ping IndexNow.

Nothing is written to disk; endpoints render these strings on request.
"""
from __future__ import annotations

import logging
import re
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from xml.sax.saxutils import escape

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import settings as cfg
from app.models.tables import Blog, Experience, Work

log = logging.getLogger(__name__)

# Static pages that always exist on the site.
STATIC_PAGES = [
    ("/", "1.0", "weekly"),
    ("/blogs", "0.9", "weekly"),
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
        blogs = db.query(Blog).filter(Blog.published.is_(True)).order_by(Blog.created_at).all()
        return [
            _url_block(f"{base}/blog/{urllib.parse.quote(b.slug, safe='')}", _lastmod(b.updated_at), "monthly", "0.8")
            for b in blogs
        ]

    if name == "experience":
        exps = db.query(Experience).order_by(Experience.created_at).all()
        return [
            _url_block(f"{base}/experience/{urllib.parse.quote(e.slug, safe='')}", _lastmod(e.updated_at), "monthly", "0.7")
            for e in exps
        ]

    raise KeyError(name)


def render_section(db: Session, name: str) -> str:
    """Full <urlset> XML for one section. Raises KeyError if unknown."""
    return _urlset(_blocks(db, name))


def _section_lastmod(db: Session, name: str) -> str:
    """Newest updated_at among a section's rows (today for static pages / empty tables)."""
    if name == "blogs":
        q = db.query(func.max(Blog.updated_at)).filter(Blog.published.is_(True))
    elif name == "experience":
        q = db.query(func.max(Experience.updated_at))
    else:
        return _today()
    return _lastmod(q.scalar())


def render_index(db: Session) -> str:
    """The <sitemapindex> XML pointing at each section."""
    base = cfg.site_url.rstrip("/")
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n\n'
        + "\n".join(
            f"  <sitemap>\n    <loc>{base}/sitemaps/{name}.xml</loc>\n    "
            f"<lastmod>{_section_lastmod(db, name)}</lastmod>\n  </sitemap>"
            for name in SECTIONS
        )
        + "\n\n</sitemapindex>\n"
    )


def summary(db: Session) -> dict:
    """Every live sitemap URL plus per-section counts (what /sitemap.xml serves right now)."""
    sections = {name: re.findall(r"<loc>([^<]+)</loc>", render_section(db, name)) for name in ("pages", "blogs", "experience")}
    return {
        "pages": len(sections["pages"]),
        "blogs": len(sections["blogs"]),
        "experience": len(sections["experience"]),
        "works": db.query(func.count(Work.id)).scalar() or 0,  # rendered on the home page, no own URLs
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "urls": [u for urls in sections.values() for u in urls],
    }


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
