"""Regression tests for the security/correctness hardening pass."""
import asyncio
import io
import time

import pyotp
import pytest
from fastapi import HTTPException

from app.tests.conftest import ADMIN_EMAIL, TEST_TOTP_SECRET

PNG = b"\x89PNG\r\n\x1a\n" + b"\0" * 32
PUBLISHED = {"slug": "pub", "title": "Pub", "excerpt": "e", "tags": [], "content": "c", "published": True}
DRAFT = {**PUBLISHED, "slug": "draft", "title": "Draft", "published": False}


def _code(step_offset: int = 0) -> str:
    return pyotp.TOTP(TEST_TOTP_SECRET).at(time.time() + 30 * step_offset)


# --- blogs: drafts need admin -------------------------------------------------

def test_drafts_need_admin(client, auth_headers):
    client.post("/blogs", json=PUBLISHED, headers=auth_headers)
    client.post("/blogs", json=DRAFT, headers=auth_headers)

    assert client.get("/blogs", params={"include_drafts": True}).status_code == 401
    assert client.get("/blogs/draft").status_code == 404
    assert client.get("/blogs/pub").status_code == 200

    r = client.get("/blogs", params={"include_drafts": True}, headers=auth_headers)
    assert {b["slug"] for b in r.json()} == {"pub", "draft"}
    assert client.get("/blogs/draft", headers=auth_headers).status_code == 200


# --- auth ---------------------------------------------------------------------

def test_login_errors_identical(client):
    wrong_email = client.post("/auth/login", json={"email": "x@example.com", "code": _code()})
    wrong_code = client.post("/auth/login", json={"email": ADMIN_EMAIL, "code": "000000"})
    assert wrong_email.status_code == wrong_code.status_code == 401
    assert wrong_email.json() == wrong_code.json() == {"detail": "Invalid credentials"}


def test_totp_replay_rejected(client):
    code = _code()
    assert client.post("/auth/login", json={"email": ADMIN_EMAIL, "code": code}).status_code == 200
    assert client.post("/auth/login", json={"email": ADMIN_EMAIL, "code": code}).status_code == 401


def test_stepup_code_replay_rejected(client, auth_headers):
    # login consumed the current step; the same code must not work for step-up
    h = {**auth_headers, "X-TOTP-Code": _code()}
    assert client.put("/settings", json={}, headers=h).status_code == 401
    # next step's code is fresh, accepted once only
    h = {**auth_headers, "X-TOTP-Code": _code(1)}
    assert client.put("/settings", json={}, headers=h).status_code == 200
    assert client.put("/settings", json={}, headers=h).status_code == 401


def test_login_rate_limited(client):
    for _ in range(5):
        assert client.post("/auth/login", json={"email": ADMIN_EMAIL, "code": "000000"}).status_code == 401
    r = client.post("/auth/login", json={"email": ADMIN_EMAIL, "code": "000000"})
    assert r.status_code == 429
    assert "Retry-After" in r.headers


def test_contact_rate_limited(client, monkeypatch):
    monkeypatch.setattr("app.controllers.contact_controller.send_contact_emails", lambda b: None)
    monkeypatch.setattr("app.controllers.contact_controller.require_email_config", lambda: ("a", "b"))
    body = {"name": "Ada", "email": "ada@example.com", "message": "hello there friend"}
    assert [client.post("/contact", json=body).status_code for _ in range(4)] == [200, 200, 200, 429]


def test_collect_rate_limited(client):
    codes = [client.post("/analytics/collect", json={"path": "/"}).status_code for _ in range(61)]
    assert codes[:60] == [202] * 60
    assert codes[60] == 429


# --- config -------------------------------------------------------------------

def _settings(**kw):
    from app.config import Settings

    base = {"env": "production", "jwt_secret": "x" * 40, "admin_totp_secret": "ABCDEFGH"}
    return Settings(_env_file=None, **{**base, **kw})


def test_production_validation():
    from app.config import validate_production

    validate_production(_settings())
    validate_production(_settings(env="development", jwt_secret="change-me", admin_totp_secret=""))
    for bad in ({"jwt_secret": "change-me"}, {"jwt_secret": "short"}, {"admin_totp_secret": ""}):
        with pytest.raises(RuntimeError):
            validate_production(_settings(**bad))


def test_admin_email_has_no_default(monkeypatch):
    from app.config import Settings

    monkeypatch.delenv("ADMIN_EMAIL", raising=False)
    assert Settings(_env_file=None).admin_email == ""


# --- uploads ------------------------------------------------------------------

def test_blog_image_rejects_svg(client, auth_headers):
    r = client.post(
        "/blog-images", headers=auth_headers,
        files={"file": ("a.svg", b"<svg xmlns='http://www.w3.org/2000/svg'/>", "image/svg+xml")},
    )
    assert r.status_code == 415


def test_blog_image_rejects_spoofed_content(client, auth_headers):
    r = client.post(
        "/blog-images", headers=auth_headers,
        files={"file": ("a.png", b"<script>alert(1)</script>", "image/png")},
    )
    assert r.status_code == 415


def test_blog_image_too_large(client, auth_headers):
    r = client.post(
        "/blog-images", headers=auth_headers,
        files={"file": ("a.png", PNG + b"\0" * (2 * 1024 * 1024), "image/png")},
    )
    assert r.status_code == 413


def test_blog_image_valid_png_passes_validation(client, auth_headers, monkeypatch):
    monkeypatch.setattr("app.services.storage_service.upload", lambda *a, **k: "http://x/y.png")
    r = client.post("/blog-images", headers=auth_headers, files={"file": ("a.png", PNG, "image/png")})
    assert r.status_code == 201


def test_sniff_image_signatures():
    from app.services.storage_service import sniff_image

    assert sniff_image(PNG) == "image/png"
    assert sniff_image(b"\xff\xd8\xff\xe0abc") == "image/jpeg"
    assert sniff_image(b"GIF89a....") == "image/gif"
    assert sniff_image(b"RIFF\0\0\0\0WEBPVP8 ") == "image/webp"
    assert sniff_image(b"nope") is None


def test_read_limited_stops_at_limit():
    from starlette.datastructures import UploadFile

    from app.services.storage_service import read_limited

    f = UploadFile(io.BytesIO(b"a" * 100))
    with pytest.raises(HTTPException) as e:
        asyncio.run(read_limited(f, 50))
    assert e.value.status_code == 413


def _step_up(n: int) -> dict:
    # Only +-1 step is accepted; clear the replay memory so each call gets a fresh code.
    from app.services import auth_service

    auth_service.reset_totp_replay()
    return {"X-TOTP-Code": _code(1)}


@pytest.fixture()
def upload_dir(tmp_path, monkeypatch):
    monkeypatch.setattr("app.controllers.settings_controller.cfg.upload_dir", str(tmp_path))
    return tmp_path


def test_resume_must_be_real_pdf(client, auth_headers, upload_dir):
    r = client.post(
        "/settings/resume", headers={**auth_headers, **_step_up(1)},
        files={"file": ("r.pdf", b"not a pdf", "application/pdf")},
    )
    assert r.status_code == 400
    assert list(upload_dir.iterdir()) == []


def test_resume_replace_deletes_old_after_commit(client, auth_headers, upload_dir, monkeypatch):
    pdf = b"%PDF-1.4 test"
    r = client.post(
        "/settings/resume", headers={**auth_headers, **_step_up(1)},
        files={"file": ("r.pdf", pdf, "application/pdf")},
    )
    assert r.status_code == 200
    old = next(upload_dir.iterdir())

    # DB update fails: old file must survive, new file must be cleaned up.
    def boom(*a, **k):
        raise RuntimeError("db down")

    monkeypatch.setattr("app.controllers.settings_controller.settings_service.update_settings", boom)
    with pytest.raises(RuntimeError):
        client.post(
            "/settings/resume", headers={**auth_headers, **_step_up(2)},
            files={"file": ("r.pdf", pdf, "application/pdf")},
        )
    assert list(upload_dir.iterdir()) == [old]
    monkeypatch.undo()
    monkeypatch.setattr("app.controllers.settings_controller.cfg.upload_dir", str(upload_dir))

    r = client.post(
        "/settings/resume", headers={**auth_headers, **_step_up(3)},
        files={"file": ("r.pdf", pdf, "application/pdf")},
    )
    assert r.status_code == 200
    files = list(upload_dir.iterdir())
    assert len(files) == 1 and files[0] != old


# --- analytics bounds ---------------------------------------------------------

def test_days_bounded(client, auth_headers):
    for path in ("/analytics/summary", "/analytics/visits", "/analytics/chats"):
        assert client.get(path, params={"days": 0}, headers=auth_headers).status_code == 422
        assert client.get(path, params={"days": 366}, headers=auth_headers).status_code == 422
        assert client.get(path, params={"days": 365}, headers=auth_headers).status_code == 200


def test_page_view_field_limits(client):
    assert client.post("/analytics/collect", json={"path": "/" + "a" * 3000}).status_code == 422
    assert client.post("/analytics/collect", json={"path": "/", "city": "c" * 500}).status_code == 422


# --- sitemap regenerate -------------------------------------------------------

def test_regenerate_returns_indexnow_status(client, auth_headers, monkeypatch):
    monkeypatch.setattr("app.config.settings.indexnow_key", "")
    r = client.post("/settings/sitemap/regenerate", headers={**auth_headers, **_step_up(1)})
    assert r.status_code == 200
    body = r.json()
    assert body["pings"] == {"indexnow": "skipped"}
    assert {"pages", "blogs", "experience", "works", "generated_at"} <= set(body["sitemap"])


def test_sitemap_has_no_disk_setting():
    from app.config import Settings

    assert not hasattr(Settings(_env_file=None), "sitemap_dir")
