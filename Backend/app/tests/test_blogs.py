"""Blog CRUD endpoint tests, including draft visibility."""

PUBLISHED = {
    "slug": "scaling-ai",
    "title": "Scaling AI",
    "excerpt": "Patterns for production AI.",
    "tags": ["AI"],
    "content": "Production AI is hard.",
    "published": True,
}
DRAFT = {**PUBLISHED, "slug": "draft-post", "title": "Draft", "published": False}


def test_drafts_hidden_by_default(client, auth_headers):
    client.post("/blogs", json=PUBLISHED, headers=auth_headers)
    client.post("/blogs", json=DRAFT, headers=auth_headers)

    public = client.get("/blogs").json()
    assert {b["slug"] for b in public} == {"scaling-ai"}

    with_drafts = client.get("/blogs", params={"include_drafts": True}, headers=auth_headers).json()
    assert {b["slug"] for b in with_drafts} == {"scaling-ai", "draft-post"}


def test_create_and_update_blog(client, auth_headers):
    created = client.post("/blogs", json=PUBLISHED, headers=auth_headers).json()
    r = client.put(
        f"/blogs/{created['id']}", json={"excerpt": "Updated excerpt."}, headers=auth_headers
    )
    assert r.status_code == 200
    assert r.json()["excerpt"] == "Updated excerpt."
