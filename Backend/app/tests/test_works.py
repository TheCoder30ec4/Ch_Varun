"""Works CRUD endpoint tests."""

PAYLOAD = {
    "slug": "ai-product-builder",
    "title": "AI Product Builder",
    "role": "Startup Labs",
    "description": "Led ML pipeline development.",
    "bullets": ["Built ML pipelines", "Designed RAG systems"],
    "tags": ["Python", "FastAPI"],
    "sort_order": 0,
}


def test_create_persists_arrays(client, auth_headers):
    r = client.post("/works", json=PAYLOAD, headers=auth_headers)
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["tags"] == ["Python", "FastAPI"]
    assert body["bullets"] == ["Built ML pipelines", "Designed RAG systems"]


def test_list_and_delete(client, auth_headers):
    created = client.post("/works", json=PAYLOAD, headers=auth_headers).json()
    assert len(client.get("/works").json()) == 1
    assert client.delete(f"/works/{created['id']}", headers=auth_headers).status_code == 204
    assert len(client.get("/works").json()) == 0


def test_update_requires_auth(client, auth_headers):
    created = client.post("/works", json=PAYLOAD, headers=auth_headers).json()
    # No auth header → unauthorized.
    r = client.put(f"/works/{created['id']}", json={"title": "X"})
    assert r.status_code == 401
