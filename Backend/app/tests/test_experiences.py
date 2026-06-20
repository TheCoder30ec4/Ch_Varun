"""Experience CRUD endpoint tests."""

PAYLOAD = {
    "slug": "ai-engineer",
    "year": "2023-24",
    "title": "AI Engineer",
    "role": "Tech Startup",
    "description": "Built production RAG pipelines.",
    "projects": [{"name": "RAG Pipeline", "description": "Vector search over docs."}],
    "sort_order": 0,
}


def test_create_and_get(client, auth_headers):
    r = client.post("/experiences", json=PAYLOAD, headers=auth_headers)
    assert r.status_code == 201, r.text
    created = r.json()
    assert created["slug"] == "ai-engineer"
    assert created["id"]

    # Public read by slug — no auth.
    r = client.get(f"/experiences/{PAYLOAD['slug']}")
    assert r.status_code == 200
    assert r.json()["title"] == "AI Engineer"


def test_list_is_public(client, auth_headers):
    client.post("/experiences", json=PAYLOAD, headers=auth_headers)
    r = client.get("/experiences")
    assert r.status_code == 200
    assert len(r.json()) == 1


def test_duplicate_slug_conflicts(client, auth_headers):
    client.post("/experiences", json=PAYLOAD, headers=auth_headers)
    r = client.post("/experiences", json=PAYLOAD, headers=auth_headers)
    assert r.status_code == 409


def test_update(client, auth_headers):
    created = client.post("/experiences", json=PAYLOAD, headers=auth_headers).json()
    r = client.put(
        f"/experiences/{created['id']}", json={"title": "Senior AI Engineer"}, headers=auth_headers
    )
    assert r.status_code == 200
    assert r.json()["title"] == "Senior AI Engineer"


def test_delete(client, auth_headers):
    created = client.post("/experiences", json=PAYLOAD, headers=auth_headers).json()
    r = client.delete(f"/experiences/{created['id']}", headers=auth_headers)
    assert r.status_code == 204
    assert client.get(f"/experiences/{PAYLOAD['slug']}").status_code == 404


def test_get_missing_returns_404(client):
    assert client.get("/experiences/nope").status_code == 404
