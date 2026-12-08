"""Uploaded images are stored on the uploads volume and served from /media."""
from app.config import settings
from app.services import storage_service

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32


def test_upload_serve_delete(client):
    url = storage_service.upload(PNG, "png", "image/png", prefix="test-media")
    assert url.startswith(settings.public_api_url.rstrip("/") + "/media/test-media/")
    path = url.split("/media", 1)[1]
    r = client.get("/media" + path)
    assert r.status_code == 200 and r.content == PNG
    assert r.headers["content-type"] == "image/png"

    storage_service.delete(url)
    assert client.get("/media" + path).status_code == 404


def test_delete_ignores_foreign_and_escaping_urls(tmp_path):
    outside = storage_service.media_dir().parent / "keep.txt"
    outside.write_text("x")
    try:
        storage_service.delete("https://abc.supabase.co/storage/v1/object/public/Website_Photos/a.png")
        storage_service.delete(settings.public_api_url.rstrip("/") + "/media/../keep.txt")
        assert outside.exists()
    finally:
        outside.unlink()


def test_bad_prefix_rejected():
    import pytest

    with pytest.raises(ValueError):
        storage_service.upload(PNG, "png", "image/png", prefix="../etc")


def test_resume_and_other_uploads_not_served(client):
    assert client.get("/media/../e2e.pdf").status_code == 404
