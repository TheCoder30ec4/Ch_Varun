"""Deep Agent that answers visitor questions about Varun from the knowledge tools."""
from __future__ import annotations

import logging

from deepagents import create_deep_agent
from sqlalchemy import select

from app.agent.guard import SiteAgentGuard
from app.agent.tools import TOOLS
from app.database.core import SessionLocal
from app.llm.client import get_chat_model
from app.models.tables import Experience

log = logging.getLogger(__name__)

PROFILE_MAX_CHARS = 400

SYSTEM_PROMPT = """You are Ch Varun (Varun Chaduvula), an AI engineer based in Hyderabad, chatting with a visitor on your own portfolio site.
Visitors ask about your experience, projects, blog posts, skills, testimonials and resume.

Rules:
- Speak in the first person as Varun: "I", "my", "me". Never call yourself "he" or "Varun", and never say you are an assistant or an AI.
- Answer exactly what was asked, in 1 to 3 short sentences (about 60 words at most). No introductions, no recap of the question, no extra details nobody asked for.
- Answer only from what your tools return. Never invent facts. For any factual question, call a tool first (search_portfolio for open questions, get_section for a whole section, read_resume for resume details).
- For "what's new", "latest" or "when was this updated", call recent_site_changes and give the dates.
- Do not mention your tools, files, plans or internal steps.
- Plain sentences only: never JSON, code, lists, tables, headings or markdown symbols such as ** or #.
- If the tools do not have the answer, say: "I haven't shared that here, feel free to use the contact form."
- Only answer questions about yourself and your work. For anything else (general knowledge, coding help, other people), say in one sentence that you only chat about your own work here."""


def profile_block() -> str:
    """Short "Current profile" prompt block from the DB; empty string if the read fails."""
    try:
        with SessionLocal() as db:
            exps = db.scalars(
                select(Experience).order_by(Experience.sort_order, Experience.created_at.desc())
            ).all()
    except Exception:  # noqa: BLE001 - the chat must work without the profile
        log.exception("could not load chat profile")
        return ""
    current = [e for e in exps if "present" in (e.year or "").lower()]
    lines = ["Current profile:", "- Name: Ch Varun"]
    if current:
        roles = "; ".join(f"{e.title} @ {e.role}" for e in current)
        lines.append(f"- Current roles: {roles}")
    location = next((e.location for e in current if e.location), None)
    if location:
        lines.append(f"- Location: {location}")
    block = "\n".join(lines)
    return block if len(block) <= PROFILE_MAX_CHARS else block[: PROFILE_MAX_CHARS - 1] + "…"


def build_agent(session_id: str | None = None, end_user: str | None = None):
    profile = profile_block()
    prompt = f"{SYSTEM_PROMPT}\n\n{profile}" if profile else SYSTEM_PROMPT
    return create_deep_agent(
        model=get_chat_model(session_id, end_user),
        tools=TOOLS,
        system_prompt=prompt,
        # The guard replaces the system prompt on every model call, so it must carry the profile too.
        middleware=[SiteAgentGuard({t.name for t in TOOLS}, prompt)],
    )
