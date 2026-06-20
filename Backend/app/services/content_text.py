"""Turn a content row into the plain text that gets embedded for RAG."""
from __future__ import annotations

from app.models.tables import Experience, Work, Blog


def experience_text(e: Experience) -> str:
    parts = [e.title, e.role, e.year, e.description or ""]
    for p in e.projects or []:
        if isinstance(p, dict):
            parts.append(f"{p.get('name', '')}: {p.get('description', '')}")
    return "\n".join(s for s in parts if s)


def work_text(w: Work) -> str:
    parts = [w.title, w.role, w.description or ""]
    parts.extend(w.bullets or [])
    if w.tags:
        parts.append("Tags: " + ", ".join(w.tags))
    return "\n".join(s for s in parts if s)


def blog_text(b: Blog) -> str:
    parts = [b.title, b.excerpt or "", b.category or "", b.content or ""]
    if b.tags:
        parts.append("Tags: " + ", ".join(b.tags))
    return "\n".join(s for s in parts if s)
