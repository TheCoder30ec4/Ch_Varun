"""Auth endpoint tests."""
import pyotp

from app.tests.conftest import ADMIN_EMAIL, TEST_TOTP_SECRET


def test_login_with_valid_code(client):
    code = pyotp.TOTP(TEST_TOTP_SECRET).now()
    r = client.post("/auth/login", json={"email": ADMIN_EMAIL, "code": code})
    assert r.status_code == 200
    body = r.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert body["expires_in"] > 0


def test_login_wrong_code_rejected(client):
    r = client.post("/auth/login", json={"email": ADMIN_EMAIL, "code": "000000"})
    assert r.status_code == 401


def test_login_unknown_email_rejected(client):
    code = pyotp.TOTP(TEST_TOTP_SECRET).now()
    r = client.post("/auth/login", json={"email": "stranger@example.com", "code": code})
    assert r.status_code == 401


def test_write_endpoint_requires_token(client):
    r = client.post("/experiences", json={"slug": "x", "year": "2024", "title": "T", "role": "R"})
    assert r.status_code == 401  # no bearer credentials
