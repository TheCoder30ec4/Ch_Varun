"""Knowledge layer: revision log, indexing, search, sections, resume."""
from __future__ import annotations

import pytest

from app.config import settings
from app.database.core import SessionLocal
from app.knowledge import (
    get_section,
    recent_changes,
    reindex_all,
    resume_text,
    tasks,
)
from app.knowledge.search import search
from app.knowledge.indexer import chunk_text
from app.knowledge.revisions import register_listeners, unregister_listeners
from app.models.tables import Testimonial as Quote
from app.models.tables import Blog, ContentRevision, Experience, KnowledgeChunk, SiteSettings, Work


@pytest.fixture(autouse=True)
def knowledge_env(monkeypatch):
    monkeypatch.setattr(settings, "embedding_backend", "fake")
    monkeypatch.setattr(tasks, "SYNC", True)
    register_listeners()
    yield
    unregister_listeners()


@pytest.fixture()
def db():
    with SessionLocal() as s:
        yield s


def _exp(**kw):
    base = dict(slug="deloitte", year="2025", title="HashedIn by Deloitte", role="Software Engineer",
                description="Builds kubernetes platforms")
    return Experience(**{**base, **kw})


def test_revision_on_create_update_delete(db):
    e = _exp()
    db.add(e)
    db.commit()
    e.role = "Senior Engineer"
    e.description = e.description + " Now leads the agent platform team." + " padding" * 20
    db.commit()
    db.delete(e)
    db.commit()

    rows = recent_changes(db, section="experience")
    assert [r["action"] for r in rows] == ["deleted", "updated", "created"]
    upd = rows[1]
    assert upd["changed_fields"] == ["role", "description"] or set(upd["changed_fields"]) == {"role", "description"}
    assert 'role: "Software Engineer" → "Senior Engineer"' in upd["summary"]
    assert 'description edited: added "Now leads the agent platform team.' in upd["summary"]
    assert upd["entity_id"] == "deloitte"


def test_no_revision_when_only_updated_at_changes(db):
    from datetime import datetime, timezone

    e = _exp()
    db.add(e)
    db.commit()
    e.updated_at = datetime.now(timezone.utc)
    db.commit()
    assert db.query(ContentRevision).filter_by(action="updated").count() == 0


def test_rollback_records_nothing(db):
    db.add(_exp())
    db.flush()
    db.rollback()
    assert db.query(ContentRevision).count() == 0
    assert db.info.get("knowledge_touched") is None


def test_recent_changes_filters_by_section_and_days(db):
    db.add_all([_exp(), Work(slug="w", title="Proj", role="Dev")])
    db.commit()
    assert {r["entity_type"] for r in recent_changes(db)} == {"experience", "work"}
    assert [r["entity_type"] for r in recent_changes(db, section="works")] == ["work"]
    assert recent_changes(db, section="blog") == []
    assert len(recent_changes(db, days=1)) == 2
    assert len(recent_changes(db, limit=1)) == 1


def test_commit_reindexes_source_and_search_finds_it(db):
    db.add_all([
        _exp(),
        Blog(slug="pg", title="Postgres tuning", content="vacuum autovacuum indexes planner", published=True),
        Blog(slug="draft", title="Secret draft", content="vacuum secret", published=False),
    ])
    db.commit()  # SYNC reindex runs on commit
    hits = search(db, "kubernetes platforms engineer", k=3)
    assert hits[0]["source_type"] == "experience" and hits[0]["source_id"] == "deloitte"
    assert hits[0]["content"].startswith("[experience] Software Engineer @ HashedIn by Deloitte (2025)")
    assert set(hits[0]) == {"source_type", "source_id", "title", "content", "source_updated_at", "score"}
    assert search(db, "vacuum planner", k=1, source_types=["blog"])[0]["source_id"] == "pg"
    assert all(h["source_id"] != "draft" for h in search(db, "vacuum", k=10))

    db.delete(db.query(Experience).one())
    db.commit()
    assert db.query(KnowledgeChunk).filter_by(source_type="experience").count() == 0


def test_reindex_all_counts_and_search(db):
    db.add_all([
        Quote(name="Ada", quote="Wonderful collaborator on rust services", published=True),
        Quote(name="Bob", quote="hidden", published=False),
    ])
    db.commit()
    db.query(KnowledgeChunk).delete()
    db.commit()
    n = reindex_all(db)
    assert n == db.query(KnowledgeChunk).count() == 1
    assert search(db, "rust collaborator")[0]["title"] == "Ada"


def test_get_section_shape(db):
    db.add_all([
        _exp(),
        Quote(name="Ada", quote="great", published=True),
        Quote(name="Bob", quote="hidden", published=False),
    ])
    db.commit()
    exp = get_section(db, "experience")
    assert exp["section"] == "experience" and exp["updated_at"]
    assert exp["items"][0]["role"] == "Software Engineer" and exp["items"][0]["updated_at"]
    assert [t["name"] for t in get_section(db, "testimonials")["items"]] == ["Ada"]
    assert get_section(db, "blogs") == {"section": "blogs", "updated_at": None, "items": []}
    with pytest.raises(ValueError):
        get_section(db, "nope")


def test_resume_change_logged_and_indexed(db, tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "upload_dir", str(tmp_path))
    s = SiteSettings(display_name="V")
    db.add(s)
    db.commit()
    assert resume_text(db) is None  # no file set

    s.resume_filename = "cv.pdf"
    db.commit()
    assert resume_text(db) is None  # file missing
    types = {r["entity_type"] for r in recent_changes(db)}
    assert "resume" in types
    settings_rev = [r for r in recent_changes(db, section="settings") if r["action"] == "updated"]
    assert settings_rev == []  # only the resume field changed


def _pdf_with_text(text: str) -> bytes:
    objs = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 100] /Contents 4 0 R "
        "/Resources << /Font << /F1 5 0 R >> >> >>",
        None,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    stream = f"BT /F1 12 Tf 10 50 Td ({text}) Tj ET"
    objs[3] = f"<< /Length {len(stream)} >>\nstream\n{stream}\nendstream"
    out, offsets = b"%PDF-1.4\n", []
    for i, o in enumerate(objs, 1):
        offsets.append(len(out))
        out += f"{i} 0 obj\n{o}\nendobj\n".encode()
    xref = len(out)
    out += f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode()
    out += b"".join(f"{o:010d} 00000 n \n".encode() for o in offsets)
    out += f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF".encode()
    return out


def test_resume_text_and_index_from_pdf(db, tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "upload_dir", str(tmp_path))
    (tmp_path / "cv.pdf").write_bytes(_pdf_with_text("Kubernetes expert in Hyderabad"))
    db.add(SiteSettings(display_name="V", resume_filename="cv.pdf"))
    db.commit()
    assert "Kubernetes expert" in resume_text(db)
    hit = search(db, "kubernetes hyderabad", source_types=["resume"])[0]
    assert hit["source_id"] == "resume" and hit["content"].startswith("[resume]")


def test_chunk_text_overlap_and_bounds():
    text = " ".join(f"word{i}" for i in range(600))
    chunks = chunk_text(text)
    assert len(chunks) > 1 and all(len(c) <= 900 for c in chunks)
    assert chunks[0][-20:] in chunks[1]  # overlap
    assert chunk_text("  ") == [] and chunk_text("short") == ["short"]
