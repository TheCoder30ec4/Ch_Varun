"""Turn site content + resume into embedded chunks."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import delete, select

from app.knowledge.embedder import embed
from app.knowledge.resume import resume_mtime, resume_path, resume_text
from app.models.tables import (
    AboutMe,
    Blog,
    Experience,
    KnowledgeChunk,
    SiteSettings,
    Testimonial,
    Work,
)

CHUNK_SIZE = 900
CHUNK_OVERLAP = 150

# (title, content, source_updated_at) before embedding; content starts with a header line.
Piece = tuple[str, str, datetime | None]


def chunk_text(text: str, size: int = CHUNK_SIZE, overlap: int = CHUNK_OVERLAP) -> list[str]:
    text = text.strip()
    if len(text) <= size:
        return [text] if text else []
    out, start = [], 0
    while start < len(text):
        end = min(start + size, len(text))
        if end < len(text):
            cut = text.rfind(" ", start + size // 2, end)
            end = cut if cut > 0 else end
        out.append(text[start:end].strip())
        if end >= len(text):
            break
        start = max(end - overlap, start + 1)
    return out


def _split(header: str, title: str, body: str, updated) -> list[Piece]:
    return [(title, f"{header}\n{c}", updated) for c in chunk_text(body)]


def _experience(e: Experience) -> list[Piece]:
    title = f"{e.role} @ {e.title}"
    header = f"[experience] {title} ({e.year})"
    lines = [e.description or "", f"Location: {e.location}" if e.location else "",
             f"Industry: {e.industry}" if e.industry else ""]
    lines += [f"Project {p.get('name')}: {p.get('description')}" for p in (e.projects or [])]
    return [(title, header + "\n" + "\n".join(x for x in lines if x), e.updated_at)]


def _work(w: Work) -> list[Piece]:
    title = f"{w.title} ({w.role})"
    lines = [w.description or ""] + [f"- {b}" for b in (w.bullets or [])]
    if w.tags:
        lines.append("Tags: " + ", ".join(w.tags))
    return [(title, f"[work] {title}\n" + "\n".join(x for x in lines if x), w.updated_at)]


def _blog(b: Blog) -> list[Piece]:
    if not b.published:
        return []
    body = "\n".join(x for x in [b.excerpt or "", b.content or ""] if x)
    return _split(f"[blog] {b.title}", b.title, body, b.updated_at)


def _testimonial(t: Testimonial) -> list[Piece]:
    if not t.published:
        return []
    who = ", ".join(x for x in [t.name, t.role, t.company] if x)
    return [(t.name, f"[testimonial] {who}\n{t.quote}", t.updated_at)]


def _about(a: AboutMe) -> list[Piece]:
    return _split("[about] About Varun", "About", a.content or "", a.updated_at)


def _settings(s: SiteSettings) -> list[Piece]:
    lines = [f"Name: {s.display_name}", f"Tagline: {s.tagline}", f"Location: {s.location}",
             f"Site: {s.site_title} - {s.site_description}",
             f"Open to work: {'yes' if s.open_to_work else 'no'}"]
    return [("Profile", "[settings] Profile and availability\n" + "\n".join(lines), s.updated_at)]


def _resume(db) -> list[Piece]:
    text = resume_text(db)
    if not text:
        return []
    mtime = resume_mtime(resume_path(db))
    return _split("[resume] Resume (PDF)", "Resume", text, mtime)


def _load(db, source_type: str, source_id: str):
    """The current source row, or None if it's gone."""
    if source_type in ("about", "settings"):
        return db.scalars(select({"about": AboutMe, "settings": SiteSettings}[source_type]).limit(1)).first()
    if source_type == "testimonial":
        try:
            return db.get(Testimonial, uuid.UUID(source_id))
        except ValueError:
            return None
    model = {"experience": Experience, "work": Work, "blog": Blog}[source_type]
    return db.scalars(select(model).where(model.slug == source_id)).first()


_BUILDERS = {"about": _about, "experience": _experience, "work": _work, "blog": _blog,
             "testimonial": _testimonial, "settings": _settings}


def _pieces(db, source_type: str, source_id: str) -> list[Piece]:
    if source_type == "resume":
        return _resume(db)
    row = _load(db, source_type, source_id)
    return _BUILDERS[source_type](row) if row is not None else []


def _embedded(db, pieces: list[Piece]) -> list[KnowledgeChunk]:
    vectors = embed([p[1] for p in pieces])
    now = datetime.now(timezone.utc)
    return [KnowledgeChunk(title=t[:300], content=c, embedding=v, source_updated_at=u, indexed_at=now)
            for (t, c, u), v in zip(pieces, vectors)]


def reindex_source(db, source_type: str, source_id: str) -> None:
    # Read + embed first and release the read transaction: embedding can be slow and
    # must not hold table locks. The delete/insert below is one short transaction.
    pieces = _pieces(db, source_type, source_id)
    db.rollback()
    chunks = _embedded(db, pieces)
    for c in chunks:
        c.source_type, c.source_id = source_type, source_id
    db.execute(delete(KnowledgeChunk).where(
        KnowledgeChunk.source_type == source_type, KnowledgeChunk.source_id == source_id))
    db.add_all(chunks)
    db.commit()


def _all_sources(db) -> list[tuple[str, str]]:
    out = [("experience", s) for s in db.scalars(select(Experience.slug))]
    out += [("work", s) for s in db.scalars(select(Work.slug))]
    out += [("blog", s) for s in db.scalars(select(Blog.slug))]
    out += [("testimonial", str(i)) for i in db.scalars(select(Testimonial.id))]
    out += [("about", "about"), ("settings", "settings"), ("resume", "resume")]
    return out


def reindex_all(db) -> int:
    per_source = [(t, i, _pieces(db, t, i)) for t, i in _all_sources(db)]
    db.rollback()
    chunks = []
    for t, i, pieces in per_source:
        for c in _embedded(db, pieces):
            c.source_type, c.source_id = t, i
            chunks.append(c)
    db.execute(delete(KnowledgeChunk))
    db.add_all(chunks)
    db.commit()
    return len(chunks)
