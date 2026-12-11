"""Pytest fixtures — run endpoint tests against a real PostgreSQL database.

Uses a dedicated `portfolio_test` database on the same PostgreSQL
instance so dev data is never touched. The DB is created if missing, the schema
is rebuilt once per session, and each test runs in isolation (tables truncated).

Requires the database container running:  docker compose up -d db
"""
from __future__ import annotations

import os

import pyotp
import pytest

# A fixed TOTP secret so tests can generate valid codes. Set BEFORE importing the
# app so settings picks it up.
TEST_TOTP_SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "admin@example.com")

os.environ["ADMIN_TOTP_SECRET"] = TEST_TOTP_SECRET
os.environ["ADMIN_EMAIL"] = ADMIN_EMAIL
os.environ["SMTP_HOST"] = "smtp.test.invalid"
os.environ["SMTP_FROM_EMAIL"] = "noreply@example.com"
os.environ.setdefault("EMBEDDING_BACKEND", "fake")  # no model download in tests
os.environ["JWT_SECRET"] = "test-secret-key-for-tests-only"
os.environ["SITE_PREVIEWS"] = "false"  # no third-party screenshot calls in tests

# Point the app at a separate test database on the same server.
_base = os.environ.get(
    "DATABASE_URL", "postgresql+psycopg://portfolio:portfolio@localhost:5432/portfolio"
)
TEST_DB_URL = _base.rsplit("/", 1)[0] + "/portfolio_test"
os.environ["DATABASE_URL"] = TEST_DB_URL


def _ensure_test_db() -> None:
    """Create the portfolio_test database if it doesn't exist yet."""
    import psycopg

    admin_dsn = _base.replace("postgresql+psycopg://", "postgresql://").rsplit("/", 1)[0] + "/postgres"
    with psycopg.connect(admin_dsn, autocommit=True) as conn:
        exists = conn.execute(
            "SELECT 1 FROM pg_database WHERE datname = 'portfolio_test'"
        ).fetchone()
        if not exists:
            conn.execute("CREATE DATABASE portfolio_test")


@pytest.fixture(scope="session", autouse=True)
def _db_schema():
    _ensure_test_db()
    # Import here so the env vars above are already in place.
    from app.config import get_settings
    get_settings.cache_clear()  # rebuild settings with the test DATABASE_URL

    from app.database.core import Base, engine, init_db

    init_db()  # creates the vector extension + all tables
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture(autouse=True)
def _reset_limits():
    from app.services import auth_service, rate_limit

    rate_limit.reset()
    auth_service.reset_totp_replay()
    yield


@pytest.fixture(autouse=True)
def _clean_tables():
    """Truncate all tables before each test for isolation."""
    from app.database.core import Base, engine
    from sqlalchemy import text

    with engine.begin() as conn:
        tables = ", ".join(t.name for t in Base.metadata.sorted_tables)
        conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
    yield


@pytest.fixture()
def client():
    from fastapi.testclient import TestClient
    from app.main import app

    with TestClient(app) as c:
        yield c


@pytest.fixture()
def auth_headers(client):
    """Log in with a valid TOTP code and return the bearer auth header."""
    code = pyotp.TOTP(TEST_TOTP_SECRET).now()
    resp = client.post("/auth/login", json={"email": ADMIN_EMAIL, "code": code})
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
