"""Analytics ingest + summary endpoint tests."""


def test_collect_is_public_and_summary_aggregates(client, auth_headers):
    # Two sessions, three views.
    client.post("/analytics/collect", json={"path": "/about", "session_id": "s1", "duration_ms": 2000})
    client.post("/analytics/collect", json={"path": "/about", "session_id": "s2", "duration_ms": 4000})
    client.post("/analytics/collect", json={"path": "/works", "session_id": "s1", "duration_ms": 1000})

    r = client.get("/analytics/summary", headers=auth_headers)
    assert r.status_code == 200
    body = r.json()
    assert body["total_views"] == 3
    assert body["unique_visitors"] == 2
    # /about has the most views → first top page.
    assert body["top_pages"][0]["path"] == "/about"
    assert body["top_pages"][0]["views"] == 2


def test_summary_requires_auth(client):
    assert client.get("/analytics/summary").status_code == 401


def test_resume_download_is_counted_but_not_a_page_view(client, auth_headers, monkeypatch):
    """A download bumps resume_downloads without inflating view stats."""
    from pathlib import Path
    import tempfile

    from app.services import settings_service

    # Stand in a real PDF so the endpoint serves instead of 404ing.
    tmp = Path(tempfile.mkdtemp())
    (tmp / "resume-test.pdf").write_bytes(b"%PDF-1.4 fake")
    monkeypatch.setattr("app.controllers.settings_controller._upload_dir", lambda: tmp)

    from app.database.core import SessionLocal
    with SessionLocal() as db:
        settings_service.update_settings(db, {"resume_filename": "resume-test.pdf"})

    client.post("/analytics/collect", json={"path": "/about", "session_id": "s1"})
    assert client.get("/settings/resume/file").status_code == 200
    assert client.get("/settings/resume/file").status_code == 200

    body = client.get("/analytics/summary", headers=auth_headers).json()
    assert body["resume_downloads"] == 2
    # The two downloads must not register as page views.
    assert body["total_views"] == 1
    assert [p["path"] for p in body["top_pages"]] == ["/about"]
