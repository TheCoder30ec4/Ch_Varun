"""Generate sitemap XML from live content and ping search engines.

The frontend serves `public/sitemaps/{pages,blogs,experience}.xml` and a
`sitemap.xml` index. This regenerates the blog/experience/works URLs from the
database with current `lastmod` dates, then notifies search engines so they
re-crawl. This is the standard, allowed indexing mechanism — Google does not
index arbitrary pages on demand.
"""
from __future__ import annotations

import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from xml.sax.saxutils import escape

from sqlalchemy.orm import Session

from app.config import settings as cfg
from app.models.tables import Blog, Experience, Work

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


def generate(db: Session) -> dict:
    """Write the sitemap files and return a summary of URL counts."""
    out_dir = Path(cfg.sitemap_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    counts: dict[str, int] = {}
    for name in SECTIONS:
        blocks = _blocks(db, name)
        counts[name] = len(blocks)
        (out_dir / f"{name}.xml").write_text(_urlset(blocks))

    (out_dir.parent / "sitemap.xml").write_text(render_index())

    return {
        **counts,
        "works": db.query(Work).count(),
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }


def ping_search_engines() -> dict:
    """Notify search engines that content changed.

    Both Google (June 2023) and Bing have retired their sitemap *ping*
    endpoints, so the legitimate mechanisms now are: (a) the sitemap is
    re-crawled on the engine's own schedule / via Search Console, and (b)
    IndexNow for instant notification if a key is configured.
    """
    results: dict[str, str] = {
        "google": "Search Console / scheduled re-crawl (no ping endpoint)",
        "bing": "Search Console / scheduled re-crawl (no ping endpoint)",
    }

    key = getattr(cfg, "indexnow_key", "") or ""
    if key:
        base = cfg.site_url.rstrip("/")
        host = urllib.parse.urlparse(base).netloc
        url = (
            f"https://api.indexnow.org/indexnow?url={urllib.parse.quote(base + '/', safe='')}"
            f"&key={urllib.parse.quote(key)}&keyLocation={urllib.parse.quote(base + '/' + key + '.txt', safe='')}"
        )
        try:
            with urllib.request.urlopen(url, timeout=8) as resp:
                results["indexnow"] = f"ok ({resp.status}) for {host}"
        except Exception as exc:  # noqa: BLE001 — best-effort
            results["indexnow"] = f"failed: {exc}"
    else:
        results["indexnow"] = "skipped (set INDEXNOW_KEY to enable instant notify)"
    return results
