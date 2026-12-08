"""Session listeners that log content edits and queue reindexing."""
from __future__ import annotations

import difflib
import json
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import event, inspect, select
from sqlalchemy.orm import Session

from app.knowledge import tasks
from app.models.tables import (
    AboutMe,
    Blog,
    ContentRevision,
    Experience,
    SiteSettings,
    Testimonial,
    Work,
)

TRACKED = {
    AboutMe: "about",
    Experience: "experience",
    Work: "work",
    Blog: "blog",
    Testimonial: "testimonial",
    SiteSettings: "settings",
}
IGNORED_FIELDS = {"id", "created_at", "updated_at"}
SHORT = 80
_TOUCHED = "knowledge_touched"

_SECTION_ALIASES = {"experiences": "experience", "works": "work", "blogs": "blog",
                    "testimonials": "testimonial"}


def _entity_id(obj, etype: str) -> str:
    if etype in ("about", "settings"):
        return etype
    return getattr(obj, "slug", None) or str(obj.id)


def _label(obj, etype: str) -> str:
    return {
        "about": lambda: "About me",
        "settings": lambda: "Site settings",
        "experience": lambda: f"{obj.title} @ {obj.role}",
        "work": lambda: obj.title,
        "blog": lambda: obj.title,
        "testimonial": lambda: obj.name,
    }[etype]()[:300]


def _fmt(v) -> str:
    return json.dumps(v, ensure_ascii=False, default=str)


def _clip(text: str, n: int = 160) -> str:
    return text if len(text) <= n else text[: n - 1] + "…"


def _describe(field: str, old, new) -> str:
    a = old if isinstance(old, str) else _fmt(old)
    b = new if isinstance(new, str) else _fmt(new)
    if len(a) <= SHORT and len(b) <= SHORT:
        return f"{field}: {_fmt(old)} → {_fmt(new)}"
    # Long text: say what was added and removed, word by word, so the agent can
    # answer "what changed" and not only "when".
    wa, wb = a.split(), b.split()
    added, removed = [], []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(a=wa, b=wb, autojunk=False).get_opcodes():
        if op in ("replace", "delete"):
            removed.append(" ".join(wa[i1:i2]))
        if op in ("replace", "insert"):
            added.append(" ".join(wb[j1:j2]))
    parts = []
    if added:
        parts.append("added " + "; ".join(f'"{_clip(x)}"' for x in added[:3]))
    if removed:
        parts.append("removed " + "; ".join(f'"{_clip(x)}"' for x in removed[:3]))
    return f"{field} edited: " + (", ".join(parts) or "whitespace only")


def _changes(session: Session, obj) -> dict[str, tuple]:
    """field -> (old, new) for real column changes. Expired attributes carry no old
    value in their history, so those are read back from the database."""
    changed = {a.key: a.history for a in inspect(obj).attrs
               if a.key not in IGNORED_FIELDS and a.history.has_changes()}
    unknown = [k for k, h in changed.items() if not h.deleted]
    stored = {}
    if unknown:
        cls = type(obj)
        with session.no_autoflush:
            row = session.execute(
                select(*[getattr(cls, k) for k in unknown]).where(cls.id == obj.id)
            ).first()
        stored = dict(zip(unknown, row or ()))
    out = {}
    for key, h in changed.items():
        old = h.deleted[0] if h.deleted else stored.get(key)
        new = h.added[0] if h.added else None
        if old != new:
            out[key] = (old, new)
    return out


def _revision(etype, eid, label, action, fields, summary) -> ContentRevision:
    return ContentRevision(entity_type=etype, entity_id=eid, entity_label=label, action=action,
                           changed_fields=fields, summary=summary,
                           changed_at=datetime.now(timezone.utc))


def _before_flush(session: Session, flush_context, instances) -> None:
    touched: set = session.info.setdefault(_TOUCHED, set())
    revs: list[ContentRevision] = []

    def resume_rev(old, new):
        touched.add(("resume", "resume"))
        action = "created" if not old else "deleted" if not new else "updated"
        summary = f"resume file: {old} → {new}" if old and new else f"resume file {action}: {new or old}"
        revs.append(_revision("resume", "resume", (new or old or "resume")[:300], action,
                              ["resume_filename"], summary))

    for obj in list(session.new):
        etype = TRACKED.get(type(obj))
        if etype is None:
            continue
        if getattr(obj, "id", None) is None:
            obj.id = uuid.uuid4()
        eid = _entity_id(obj, etype)
        touched.add((etype, eid))
        revs.append(_revision(etype, eid, _label(obj, etype), "created", [], f"created {etype}"))
        if etype == "settings" and obj.resume_filename:
            resume_rev(None, obj.resume_filename)

    for obj in list(session.dirty):
        etype = TRACKED.get(type(obj))
        if etype is None or not session.is_modified(obj):
            continue
        changes = _changes(session, obj)
        if "slug" in changes and changes["slug"][0]:  # old slug's chunks must go
            touched.add((etype, changes["slug"][0]))
        if etype == "settings" and "resume_filename" in changes:
            resume_rev(*changes.pop("resume_filename"))
        if not changes:
            continue
        eid = _entity_id(obj, etype)
        touched.add((etype, eid))
        revs.append(_revision(etype, eid, _label(obj, etype), "updated", list(changes),
                              "; ".join(_describe(f, o, n) for f, (o, n) in changes.items())))

    for obj in list(session.deleted):
        etype = TRACKED.get(type(obj))
        if etype is None:
            continue
        eid = _entity_id(obj, etype)
        touched.add((etype, eid))
        revs.append(_revision(etype, eid, _label(obj, etype), "deleted", [], f"deleted {etype}"))
        if etype == "settings" and obj.resume_filename:
            resume_rev(obj.resume_filename, None)

    session.add_all(revs)


def _after_commit(session: Session) -> None:
    tasks.schedule_reindex(session.info.pop(_TOUCHED, None) or set())


def _after_rollback(session: Session) -> None:
    session.info.pop(_TOUCHED, None)


_LISTENERS = (("before_flush", _before_flush), ("after_commit", _after_commit),
              ("after_rollback", _after_rollback))


def register_listeners() -> None:
    for name, fn in _LISTENERS:
        if not event.contains(Session, name, fn):
            event.listen(Session, name, fn)


def unregister_listeners() -> None:
    for name, fn in _LISTENERS:
        if event.contains(Session, name, fn):
            event.remove(Session, name, fn)


def recent_changes(db, section: str | None = None, days: int | None = None,
                   limit: int = 20) -> list[dict]:
    stmt = select(ContentRevision).order_by(ContentRevision.changed_at.desc()).limit(limit)
    if section:
        stmt = stmt.where(ContentRevision.entity_type == _SECTION_ALIASES.get(section, section))
    if days is not None:
        stmt = stmt.where(ContentRevision.changed_at >= datetime.now(timezone.utc) - timedelta(days=days))
    return [
        {
            "entity_type": r.entity_type,
            "entity_id": r.entity_id,
            "entity_label": r.entity_label,
            "action": r.action,
            "changed_fields": list(r.changed_fields or []),
            "summary": r.summary,
            "changed_at": r.changed_at.isoformat(),
        }
        for r in db.scalars(stmt)
    ]
