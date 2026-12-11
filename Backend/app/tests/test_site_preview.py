"""Landing-page previews for projects (the screenshot service itself is stubbed)."""
from __future__ import annotations

import uuid

import pytest

from app.services import site_preview

JPEG = b"\xff\xd8\xff" + b"\x00" * 200
WORK = {"slug": "shop", "title": "Shop", "role": "Built it", "link": "https://example.com/"}


@pytest.mark.parametrize("url", ["http://127.0.0.1/", "http://localhost:8000/", "http://10.0.0.5/",
                                 "http://169.254.169.254/latest/", "file:///etc/passwd", "ftp://8.8.8.8/", "notaurl"])
def test_private_and_non_http_links_are_refused(url):
    with pytest.raises(site_preview.UnsafeUrl):
        site_preview.check_url(url)


def test_public_ip_link_is_allowed():
    assert site_preview.check_url("https://8.8.8.8/") == "https://8.8.8.8/"


def test_project_without_image_gets_screenshot(client, auth_headers, monkeypatch):
    calls = []
    monkeypatch.setattr(site_preview, "capture", lambda url: calls.append(url) or JPEG)
    work = client.post("/works", json=WORK, headers=auth_headers).json()
    assert work["image"] is None  # previews are off in tests; refresh is called directly
    url = site_preview.refresh(uuid.UUID(work["id"]))
    assert calls == ["https://example.com/"]
    assert f"/media/{site_preview.PREFIX}/" in url and url.endswith(".jpg")
    assert client.get("/works/shop").json()["image"] == url


def test_uploaded_image_is_kept_unless_forced(client, auth_headers, monkeypatch):
    monkeypatch.setattr(site_preview, "capture", lambda url: JPEG)
    work = client.post("/works", json={**WORK, "image": "https://cdn.example.com/mine.png"}, headers=auth_headers).json()
    assert site_preview.refresh(uuid.UUID(work["id"])) is None
    assert client.get("/works/shop").json()["image"] == "https://cdn.example.com/mine.png"
    r = client.post(f"/works/{work['id']}/preview", headers=auth_headers)
    assert r.status_code == 200 and f"/{site_preview.PREFIX}/" in r.json()["image"]


def test_refresh_endpoint_needs_admin_and_a_public_link(client, auth_headers, monkeypatch):
    monkeypatch.setattr(site_preview, "capture", lambda url: JPEG)
    work = client.post("/works", json={**WORK, "link": None}, headers=auth_headers).json()
    assert client.post(f"/works/{work['id']}/preview").status_code in (401, 403)
    assert client.post(f"/works/{work['id']}/preview", headers=auth_headers).status_code == 400
    client.put(f"/works/{work['id']}", json={"link": "http://192.168.1.1/"}, headers=auth_headers)
    r = client.post(f"/works/{work['id']}/preview", headers=auth_headers)
    assert r.status_code == 400 and "not a public address" in r.json()["detail"]


def test_capture_failure_is_a_502(client, auth_headers, monkeypatch):
    def boom(url):
        raise ValueError("service down")
    monkeypatch.setattr(site_preview, "capture", boom)
    work = client.post("/works", json=WORK, headers=auth_headers).json()
    assert client.post(f"/works/{work['id']}/preview", headers=auth_headers).status_code == 502
