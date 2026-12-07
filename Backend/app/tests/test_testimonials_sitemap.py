"""Testimonials API, dynamic sitemaps, IndexNow key file, TOTP input hardening."""
import uuid

import pyotp

from app.tests.conftest import ADMIN_EMAIL, TEST_TOTP_SECRET

BODY = {"name": "Ada", "quote": "Great engineer.", "published": True}


def _mk(client, h, **kw):
    r = client.post("/testimonials", json={**BODY, **kw}, headers=h)
    assert r.status_code == 201, r.text
    return r.json()


# --- testimonials -------------------------------------------------------------

def test_public_hides_unpublished_and_orders(client, auth_headers):
    _mk(client, auth_headers, name="B", sort_order=2)
    _mk(client, auth_headers, name="A", sort_order=1)
    _mk(client, auth_headers, name="Hidden", published=False)
    r = client.get("/testimonials")
    assert r.status_code == 200
    assert [t["name"] for t in r.json()] == ["A", "B"]


def test_admin_sees_unpublished(client, auth_headers):
    _mk(client, auth_headers, name="Hidden", published=False)
    _mk(client, auth_headers)
    r = client.get("/testimonials?include_unpublished=true", headers=auth_headers)
    assert r.status_code == 200 and len(r.json()) == 2


def test_include_unpublished_requires_token(client):
    assert client.get("/testimonials?include_unpublished=true").status_code == 401


def test_writes_require_token(client):
    tid = str(uuid.uuid4())
    assert client.post("/testimonials", json=BODY).status_code in (401, 403)
    assert client.put(f"/testimonials/{tid}", json=BODY).status_code in (401, 403)
    assert client.delete(f"/testimonials/{tid}").status_code in (401, 403)


def test_crud_roundtrip(client, auth_headers):
    t = _mk(client, auth_headers, role="EM", company="X", link_url="https://linkedin.com/p/1")
    assert {"id", "created_at", "updated_at", "sort_order", "avatar_url"} <= t.keys()
    r = client.put(f"/testimonials/{t['id']}", json={**BODY, "name": "Grace", "published": False}, headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["name"] == "Grace" and r.json()["role"] is None  # full replace
    assert client.get("/testimonials").json() == []
    assert client.delete(f"/testimonials/{t['id']}", headers=auth_headers).status_code == 204
    assert client.get("/testimonials?include_unpublished=true", headers=auth_headers).json() == []


def test_404s(client, auth_headers):
    tid = uuid.uuid4()
    assert client.put(f"/testimonials/{tid}", json=BODY, headers=auth_headers).status_code == 404
    assert client.delete(f"/testimonials/{tid}", headers=auth_headers).status_code == 404


def test_validation(client, auth_headers):
    bad = [
        {"name": ""}, {"name": "x" * 121}, {"quote": ""}, {"quote": "q" * 1201},
        {"role": "r" * 161}, {"company": "c" * 161},
        {"link_url": "http://insecure.example"}, {"link_url": "javascript:alert(1)"},
        {"avatar_url": "http://x.example/a.png"}, {"avatar_url": "/etc/passwd"},
        {"avatar_url": "/blog-images/../x"}, {"avatar_url": "/blog-images/"},
        {"avatar_url": "https://" + "a" * 700},
    ]
    for patch in bad:
        r = client.post("/testimonials", json={**BODY, **patch}, headers=auth_headers)
        assert r.status_code == 422, patch
    ok = client.post(
        "/testimonials",
        json={**BODY, "avatar_url": "/blog-images/abc123", "link_url": "https://x.example/p"},
        headers=auth_headers,
    )
    assert ok.status_code == 201


# --- sitemaps -----------------------------------------------------------------

def _blog(client, h, slug, published):
    r = client.post("/blogs", json={
        "slug": slug, "title": slug, "excerpt": "e", "content": "c",
        "published": published, "tags": [],
    }, headers=h)
    assert r.status_code == 201, r.text


def test_sitemap_index(client):
    r = client.get("/sitemap.xml")
    assert r.status_code == 200
    assert r.headers["content-type"] == "application/xml; charset=utf-8"
    assert r.headers["cache-control"] == "public, max-age=3600"
    for n in ("pages", "blogs", "experience"):
        assert f"<loc>https://ch-varun.xyz/sitemaps/{n}.xml</loc>" in r.text
    assert "<sitemapindex" in r.text


def test_sitemap_pages(client):
    r = client.get("/sitemaps/pages.xml")
    assert r.status_code == 200
    assert r.headers["cache-control"] == "public, max-age=3600"
    assert r.text.count("<loc>") == 2
    assert "<loc>https://ch-varun.xyz/</loc>" in r.text
    assert "<loc>https://ch-varun.xyz/blogs</loc>" in r.text


def test_sitemap_blogs_only_published(client, auth_headers):
    _blog(client, auth_headers, "live-post", True)
    _blog(client, auth_headers, "draft-post", False)
    r = client.get("/sitemaps/blogs.xml")
    assert r.status_code == 200
    assert "/blog/live-post</loc>" in r.text
    assert "draft-post" not in r.text
    import re
    assert re.search(r"<lastmod>\d{4}-\d{2}-\d{2}</lastmod>", r.text)


def test_sitemap_experience(client, auth_headers):
    r = client.post("/experiences", json={
        "slug": "acme", "year": "2024", "title": "Acme", "role": "Eng",
    }, headers=auth_headers)
    assert r.status_code == 201, r.text
    r = client.get("/sitemaps/experience.xml")
    assert "<loc>https://ch-varun.xyz/experience/acme</loc>" in r.text


def test_sitemap_unknown_404(client):
    assert client.get("/sitemaps/nope.xml").status_code == 404


def test_legacy_settings_sitemap_routes_gone(client):
    assert client.get("/settings/sitemap.xml").status_code == 404
    assert client.get("/settings/sitemap/pages.xml").status_code == 404


def test_indexnow_key_file(client, monkeypatch):
    assert client.get("/abcdef12345678.txt").status_code == 404
    monkeypatch.setattr("app.config.settings.indexnow_key", "abcdef12345678")
    r = client.get("/abcdef12345678.txt")
    assert r.status_code == 200 and r.text == "abcdef12345678"
    assert client.get("/other12345678.txt").status_code == 404


# --- TOTP input hardening -----------------------------------------------------

def test_login_non_ascii_or_malformed_code_is_422_not_500(client):
    for code in ("１２３４５６", "12345", "1234567", "abcdef", ""):
        r = client.post("/auth/login", json={"email": ADMIN_EMAIL, "code": code})
        assert r.status_code == 422, code


def test_verify_totp_non_ascii_returns_false():
    from app.services.auth_service import verify_totp

    assert verify_totp("１２３４５６") is False
    assert verify_totp("héllo!") is False


def test_step_up_header_non_ascii_is_401(client, auth_headers):
    h = {**auth_headers, "X-TOTP-Code": "12345é".encode("latin-1").decode("latin-1")}
    r = client.post("/settings/sitemap/regenerate", headers={k: v.encode("latin-1") for k, v in h.items()})
    assert r.status_code == 401
