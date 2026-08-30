"""Generate `llms.txt` — a plain-text site summary for AI crawlers.

Follows the llmstxt.org convention: an H1 with the site name, a blockquote
summary, then H2 sections of annotated links. The point is to hand an LLM a
clean, curated map of the site instead of making it infer structure from
rendered HTML.

Built from live DB content (same source as the sitemap) so it never drifts
from what's actually published.
"""
from __future__ import annotations

from pathlib import Path

from sqlalchemy.orm import Session

from app.config import settings as cfg
from app.models.tables import AboutMe, Blog, Experience, SiteSettings, Work
from app.services import about_service, settings_service


def _clean(text: str | None, limit: int = 200) -> str:
    """Collapse whitespace/markdown noise into a single-line annotation."""
    if not text:
        return ""
    flat = " ".join(text.replace("\n", " ").split())
    # Strip the most common inline markdown so annotations read as prose.
    for token in ("**", "__", "`", "*", "#"):
        flat = flat.replace(token, "")
    flat = flat.strip()
    if len(flat) <= limit:
        return flat
    return flat[: limit - 1].rsplit(" ", 1)[0] + "…"


def render(db: Session) -> str:
    """Build the full llms.txt document from live content."""
    base = cfg.site_url.rstrip("/")
    st: SiteSettings = settings_service.get_settings(db)
    about: AboutMe = about_service.get_about(db)

    name = (st.display_name or "").strip() or "Ch Varun"
    title = (st.site_title or "").strip() or name

    lines: list[str] = [f"# {title}", ""]

    # Blockquote summary — site description, tagline, then location.
    summary_bits = [
        (st.site_description or "").strip(),
        (st.tagline or "").strip(),
    ]
    summary = " ".join(b for b in summary_bits if b) or f"Personal site of {name}."
    if (st.location or "").strip():
        summary = f"{summary.rstrip('.')}. Based in {st.location.strip()}."
    lines += [f"> {_clean(summary, 300)}", ""]

    # Free-form context: the About copy. Kept as real markdown (llms.txt is a
    # markdown format) rather than flattened, so headings and bullets survive —
    # only the H1 is demoted so it can't compete with the document title.
    about_md = (about.content or "").strip()
    if about_md:
        body = "\n".join(
            f"#{ln}" if ln.startswith("# ") else ln
            for ln in about_md.splitlines()
        )
        lines += ["## About", "", body, ""]

    if st.open_to_work:
        lines += ["Currently open to new roles and opportunities.", ""]

    # ── Pages ──
    lines += [
        "## Pages",
        "",
        f"- [Home]({base}/): Landing page and introduction.",
        f"- [About]({base}/about): Background, skills, and interests.",
        f"- [Experience]({base}/experience): Career timeline and roles.",
        f"- [Works]({base}/works): Selected projects and engineering work.",
        f"- [Blogs]({base}/blogs): Writing on AI, engineering, and systems.",
        f"- [Contact]({base}/contact): Get in touch.",
        "",
    ]

    # ── Experience ──
    exps = (
        db.query(Experience)
        .order_by(Experience.sort_order, Experience.created_at.desc())
        .all()
    )
    if exps:
        lines += ["## Experience", ""]
        for e in exps:
            meta = " · ".join(x for x in [e.title, e.role, e.year] if x)
            note = _clean(e.description) or meta
            lines.append(f"- [{meta}]({base}/experience/{e.slug}): {note}")
        lines.append("")

    # ── Works ──
    works = (
        db.query(Work).order_by(Work.sort_order, Work.created_at.desc()).all()
    )
    if works:
        lines += ["## Projects", ""]
        for w in works:
            note = _clean(w.description) or w.role or ""
            tags = ", ".join(w.tags or [])
            if tags:
                note = f"{note} (Tech: {tags})" if note else f"Tech: {tags}"
            link = w.link or f"{base}/works"
            lines.append(f"- [{w.title}]({link}): {note}")
        lines.append("")

    # ── Blogs (published only) ──
    blogs = [b for b in db.query(Blog).order_by(Blog.date_published.desc().nullslast()).all() if b.published]
    if blogs:
        lines += ["## Writing", ""]
        for b in blogs:
            note = _clean(b.excerpt) or _clean(b.content, 160)
            lines.append(f"- [{b.title}]({base}/blog/{b.slug}): {note}")
        lines.append("")

    # ── Machine-readable pointers ──
    lines += [
        "## Optional",
        "",
        f"- [Sitemap]({base}/sitemap.xml): Full URL index.",
        f"- [robots.txt]({base}/robots.txt): Crawl directives.",
        "",
    ]

    return "\n".join(lines)


def generate(db: Session) -> dict:
    """Write llms.txt next to the sitemaps and return a short summary."""
    content = render(db)
    # sitemap_dir points at `<public>/sitemaps`; llms.txt belongs at the root.
    out_path = Path(cfg.sitemap_dir).parent / "llms.txt"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(content)
    return {"bytes": len(content), "path": str(out_path)}
