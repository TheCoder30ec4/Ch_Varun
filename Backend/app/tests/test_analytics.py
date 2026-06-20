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
