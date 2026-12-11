"""Application configuration loaded from environment / .env."""
from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # "production" enables startup checks on secrets (see validate_production).
    env: str = "development"

    # Database
    database_url: str = "postgresql+psycopg://portfolio:portfolio@localhost:5432/portfolio"

    # API / CORS
    cors_origins: str = "http://localhost:5173"

    # Auth
    admin_email: str = ""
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

    # Optional IndexNow key for instant search-engine notification.
    indexnow_key: str = ""

    # Cloudflare cache Worker. Content writes ping this so the public site
    # updates immediately instead of waiting for the nightly cron.
    cache_worker_url: str = ""
    cache_refresh_secret: str = ""

    # Screenshot each project's landing page (third-party service) as its preview image.
    site_previews: bool = True

    # Public base URL of this API; uploaded images are served from {public_api_url}/media/...
    public_api_url: str = "https://api.ch-varun.xyz"

    # LLM gateway (OpenAI-compatible) for the site's chat agent. Values come from env;
    # CF_ACCESS_* is the Cloudflare Access service token in front of the gateway.
    llm_base_url: str = ""
    llm_api_key: str = ""
    llm_model: str = "qwen3:14b"
    llm_timeout_s: float = 300.0
    cf_access_client_id: str = ""
    cf_access_client_secret: str = ""

    # Knowledge index for the agent (pgvector). "fastembed" in prod; "fake" in tests
    # gives deterministic vectors without downloading a model.
    embedding_backend: str = "fastembed"
    embedding_model: str = "BAAI/bge-small-en-v1.5"
    embedding_dim: int = 384
    embedding_cache_dir: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @field_validator(
        "smtp_port", "smtp_use_tls", "smtp_use_ssl", "cookie_secure",
        "jwt_expire_minutes", "access_token_minutes", "refresh_token_minutes",
        "llm_timeout_s", "embedding_dim",
        mode="before",
    )
    @classmethod
    def _empty_is_default(cls, v, info):
        # An empty env var (e.g. unset Coolify field) means "use the default".
        if isinstance(v, str) and not v.strip():
            return cls.model_fields[info.field_name].default
        return v

    @field_validator("database_url")
    @classmethod
    def _normalize_db_url(cls, v: str) -> str:
        # Accept a plain postgres:// URL and route it through the psycopg3 driver.
        if v.startswith("postgresql://"):
            return v.replace("postgresql://", "postgresql+psycopg://", 1)
        return v


DEFAULT_JWT_SECRET = "change-me"


def validate_production(s: Settings) -> None:
    """Refuse to start in production with weak or missing secrets."""
    if s.env.lower() != "production":
        return
    problems = []
    if s.jwt_secret == DEFAULT_JWT_SECRET or len(s.jwt_secret) < 32:
        problems.append("JWT_SECRET must be set and at least 32 characters")
    if not s.admin_totp_secret:
        problems.append("ADMIN_TOTP_SECRET must be set")
    if problems:
        raise RuntimeError("Refusing to start in production: " + "; ".join(problems))


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
