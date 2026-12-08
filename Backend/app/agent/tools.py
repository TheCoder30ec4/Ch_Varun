"""LangChain tools the chat agent can call. Each opens its own DB session."""
from __future__ import annotations

import json
from typing import Any

from langchain_core.tools import tool

from app.database.core import SessionLocal

# tool name -> status line shown in the chat bubble while it runs
TOOL_STATUS = {
    "search_portfolio": "Searching his portfolio…",
    "get_section": "Looking through his site…",
    "recent_site_changes": "Checking what changed recently…",
    "read_resume": "Reading his resume…",
}

_MAX_CHARS = 12000
# Small models copy the voice of what they read; site copy is often first person.
_HEADER = "Facts about Varun (answer about him in the third person, never as \"I\"):\n"


def _dump(data: Any) -> str:
    text = json.dumps(data, default=str, ensure_ascii=False)
    text = text if len(text) <= _MAX_CHARS else text[:_MAX_CHARS] + "…(truncated)"
    return _HEADER + text


@tool
def search_portfolio(query: str, sections: list[str] | None = None) -> str:
    """Semantic search over Varun's site content and resume. `sections` optionally limits
    to any of: about, experience, work, blog, testimonial, settings, resume."""
    from app.knowledge.search import search

    with SessionLocal() as db:
        return _dump(search(db, query, k=6, source_types=sections or None))


@tool
def get_section(name: str) -> str:
    """Current full content of one site section. name is one of: about, experience, works,
    blogs, testimonials, settings. Each item carries its updated_at date."""
    from app.knowledge.search import get_section as _get_section

    with SessionLocal() as db:
        return _dump(_get_section(db, name))


@tool
def recent_site_changes(section: str | None = None, days: int | None = None) -> str:
    """What changed on the site and when (newest first). Use for questions like
    "what's new" or "when was this updated". Optional `section` filter and `days` window."""
    from app.knowledge.search import recent_changes

    with SessionLocal() as db:
        return _dump(recent_changes(db, section=section, days=days, limit=20))


@tool
def read_resume() -> str:
    """Full text of Varun's uploaded resume (PDF), with the date it was last changed."""
    from app.knowledge.search import recent_changes, resume_text

    with SessionLocal() as db:
        text = resume_text(db)
        changes = recent_changes(db, section="resume", limit=1)
    if not text:
        return "No resume has been uploaded."
    when = f"Resume last changed: {changes[0]['changed_at']}\n" if changes else ""
    return _HEADER + when + text[:_MAX_CHARS]


TOOLS = [search_portfolio, get_section, recent_site_changes, read_resume]
