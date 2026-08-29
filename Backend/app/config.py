"""Application configuration loaded from environment / .env."""
from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Database
    database_url: str = "postgresql+psycopg://portfolio:portfolio@localhost:5432/portfolio"

    # API / CORS
    cors_origins: str = "http://localhost:5173"

    # Auth
    admin_email: str = "varun30ec4@gmail.com"
    admin_totp_secret: str = ""
    jwt_secret: str = "change-me"
    jwt_expire_minutes: int = 720  # legacy; access/refresh below take precedence

    # Session: short-lived access token, longer refresh token (rotated while active).
    access_token_minutes: int = 15
    refresh_token_minutes: int = 60 * 8  # absolute cap; re-login with TOTP after this
    # httpOnly refresh cookie. secure=True in prod (HTTPS); samesite "lax" for
    # same-site, "none" (+secure) for cross-site. cookie_domain optional.
    refresh_cookie_name: str = "admin_refresh"
    cookie_secure: bool = False
    cookie_samesite: str = "lax"
    cookie_domain: str = ""

    # Contact form email delivery
    contact_recipient_email: str = ""
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from_email: str = ""
    smtp_from_name: str = "Ch Varun"
    smtp_use_tls: bool = True
    smtp_use_ssl: bool = False

    # Uploads (resume, etc.) — directory on disk, created on demand.
    upload_dir: str = "uploads"

    # Public origin of the site (used for sitemap absolute URLs).
    site_url: str = "https://ch-varun.xyz"

    # Where to write generated sitemaps. Defaults to the frontend's public dir
    # so they are served as static files. Override in prod.
    sitemap_dir: str = "../Frontend/Ch-Varun.xyz/public/sitemaps"

    # Optional IndexNow key for instant search-engine notification.
    indexnow_key: str = ""

    # Cloudflare cache Worker. Content writes ping this so the public site
    # updates immediately instead of waiting for the nightly cron.
    cache_worker_url: str = ""
    cache_refresh_secret: str = ""

    # Supabase Storage (image uploads — logos, work/blog images, about photo).
    supabase_url: str = ""
    supabase_service_key: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @field_validator("database_url")
    @classmethod
    def _normalize_db_url(cls, v: str) -> str:
        # Accept a plain postgres:// URL and route it through the psycopg3 driver.
        if v.startswith("postgresql://"):
            return v.replace("postgresql://", "postgresql+psycopg://", 1)
        return v


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
