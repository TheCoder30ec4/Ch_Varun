"""MCP server for managing site content, served at /mcp behind an API key.

Tools reuse the same services and schemas as the admin API, so validation,
revision history and chat reindexing behave exactly like an admin-panel edit.
"""
from __future__ import annotations

import json
import threading
import uuid
from datetime import datetime, timezone
from typing import Any, Literal

import anyio
from mcp.server.mcpserver import MCPServer
from mcp.server.transport_security import TransportSecuritySettings
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings as cfg
from app.database.core import SessionLocal
from app.models.tables import Blog, Experience, Testimonial, Work
from app.schemas.content import (
    BlogCreate,
    BlogOut,
    BlogUpdate,
    ExperienceCreate,
    ExperienceOut,
    ExperienceUpdate,
    WorkCreate,
    WorkOut,
    WorkUpdate,
)
from app.schemas.settings import SettingsUpdate
from app.schemas.testimonials import Testimonial as TestimonialOut
from app.schemas.testimonials import TestimonialIn
from app.services import (
    about_service,
    api_key_service,
    cache_service,
    content_service,
    settings_service,
    site_preview,
    sitemap_service,
)

Kind = Literal["blogs", "experiences", "works", "testimonials"]

_MODELS: dict[str, tuple[type, type[BaseModel]]] = {
    "blogs": (Blog, BlogOut),
    "experiences": (Experience, ExperienceOut),
    "works": (Work, WorkOut),
    "testimonials": (Testimonial, TestimonialOut),
}

INSTRUCTIONS = """Manage the content of ch-varun.xyz, Varun Chaduvula's portfolio site.
Content kinds: blogs, experiences, works (projects), testimonials, plus the About text and site settings.
Use list_items/get_item to read; create_*/update_*/delete_item to change. Items are referenced by id or slug.
New blog posts are drafts unless you pass published=true; use publish_blog to put one live.
Blog content is Markdown. After publishing or changing pages, call refresh_sitemap so search engines are told."""


class McpBlogCreate(BlogCreate):
    published: bool = Field(False, description="Drafts by default; set true to publish now")


class TestimonialPatch(BaseModel):
    name: str | None = None
    role: str | None = None
    company: str | None = None
    quote: str | None = None
    avatar_url: str | None = None
    link_url: str | None = None
    sort_order: int | None = None
    published: bool | None = None


def _refresh_cache() -> None:
    threading.Thread(target=cache_service.refresh, daemon=True).start()


def _out(kind: str, obj: Any) -> dict:
    return _MODELS[kind][1].model_validate(obj, from_attributes=True).model_dump(mode="json")


def _find(db: Session, kind: str, ref: str):
    model = _MODELS[kind][0]
    try:
        obj = db.get(model, uuid.UUID(ref))
    except ValueError:
        obj = db.scalar(select(model).where(model.slug == ref)) if hasattr(model, "slug") else None
    if obj is None:
        raise ValueError(f"No {kind[:-1]} with id or slug {ref!r}")
    return obj


def _create(kind: str, data: dict) -> dict:
    with SessionLocal() as db:
        try:
            obj = content_service.create(db, _MODELS[kind][0], data)
        except content_service.SlugConflictError:
            raise ValueError(f"slug {data.get('slug')!r} already exists")
        out = _out(kind, obj)
    _refresh_cache()
    return out


def _update(kind: str, ref: str, changes: dict) -> dict:
    if not changes:
        raise ValueError("No fields to change")
    with SessionLocal() as db:
        obj = _find(db, kind, ref)
        try:
            obj = content_service.update(db, _MODELS[kind][0], obj.id, changes)
        except content_service.SlugConflictError:
            raise ValueError(f"slug {changes.get('slug')!r} already exists")
        out = _out(kind, obj)
    _refresh_cache()
    return out


def build() -> MCPServer:
    mcp = MCPServer(name="ch-varun-site", instructions=INSTRUCTIONS)

    @mcp.tool()
    def list_items(kind: Kind, include_unpublished: bool = True) -> list[dict]:
        """List blogs, experiences, works or testimonials (short form: id, slug, title, published, updated_at)."""
        model = _MODELS[kind][0]
        with SessionLocal() as db:
            rows = db.scalars(select(model)).all()
            items = []
            for r in rows:
                if not include_unpublished and getattr(r, "published", True) is False:
                    continue
                items.append({
                    "id": str(r.id),
                    "slug": getattr(r, "slug", None),
                    "title": getattr(r, "title", None) or getattr(r, "name", None),
                    "published": getattr(r, "published", None),
                    "sort_order": getattr(r, "sort_order", None),
                    "updated_at": r.updated_at.isoformat() if r.updated_at else None,
                })
        return items

    @mcp.tool()
    def get_item(kind: Kind, ref: str) -> dict:
        """Full record of one item, by id or slug."""
        with SessionLocal() as db:
            return _out(kind, _find(db, kind, ref))

    @mcp.tool()
    def delete_item(kind: Kind, ref: str) -> str:
        """Permanently delete one item, by id or slug."""
        with SessionLocal() as db:
            obj = _find(db, kind, ref)
            content_service.delete(db, _MODELS[kind][0], obj.id)
        _refresh_cache()
        return f"Deleted {kind[:-1]} {ref}"

    @mcp.tool()
    def create_blog(blog: McpBlogCreate) -> dict:
        """Create a blog post (Markdown content). Saved as a draft unless published=true."""
        data = blog.model_dump(mode="json")
        if data["published"] and not data.get("date_published"):
            data["date_published"] = datetime.now(timezone.utc).isoformat()
        return _create("blogs", data)

    @mcp.tool()
    def update_blog(ref: str, changes: BlogUpdate) -> dict:
        """Change fields of a blog post (only the fields you pass)."""
        return _update("blogs", ref, changes.model_dump(mode="json", exclude_unset=True))

    @mcp.tool()
    def publish_blog(ref: str, published: bool = True) -> dict:
        """Publish (or unpublish) a blog post. Sets date_published on first publish."""
        changes: dict = {"published": published}
        with SessionLocal() as db:
            if published and _find(db, "blogs", ref).date_published is None:
                changes["date_published"] = datetime.now(timezone.utc)
        return _update("blogs", ref, changes)

    @mcp.tool()
    def create_experience(experience: ExperienceCreate) -> dict:
        """Add a work-experience entry."""
        return _create("experiences", experience.model_dump(mode="json"))

    @mcp.tool()
    def update_experience(ref: str, changes: ExperienceUpdate) -> dict:
        """Change fields of an experience entry (only the fields you pass)."""
        return _update("experiences", ref, changes.model_dump(mode="json", exclude_unset=True))

    @mcp.tool()
    def create_work(work: WorkCreate) -> dict:
        """Add a project to the Works section. With a link and no image, a landing-page screenshot is added shortly after."""
        out = _create("works", work.model_dump(mode="json"))
        if out.get("link") and not out.get("image"):
            site_preview.schedule(uuid.UUID(out["id"]))
        return out

    @mcp.tool()
    def update_work(ref: str, changes: WorkUpdate) -> dict:
        """Change fields of a project (only the fields you pass). A new link gets a new landing-page screenshot."""
        data = changes.model_dump(mode="json", exclude_unset=True)
        out = _update("works", ref, data)
        if data.get("link"):
            site_preview.schedule(uuid.UUID(out["id"]))
        return out

    @mcp.tool()
    def create_testimonial(testimonial: TestimonialIn) -> dict:
        """Add a testimonial (hidden until published=true)."""
        return _create("testimonials", testimonial.model_dump())

    @mcp.tool()
    def update_testimonial(ref: str, changes: TestimonialPatch) -> dict:
        """Change fields of a testimonial (only the fields you pass)."""
        with SessionLocal() as db:
            current = _out("testimonials", _find(db, "testimonials", ref))
        merged = TestimonialIn.model_validate(current | changes.model_dump(exclude_unset=True))
        return _update("testimonials", ref, merged.model_dump())

    @mcp.tool()
    def get_about() -> dict:
        """The About section text (Markdown) and photo URL."""
        with SessionLocal() as db:
            row = about_service.get_about(db)
            return {"content": row.content, "photo": row.photo}

    @mcp.tool()
    def update_about(content: str) -> dict:
        """Replace the About section text (Markdown)."""
        with SessionLocal() as db:
            row = about_service.update_about(db, {"content": content})
            out = {"content": row.content, "photo": row.photo}
        _refresh_cache()
        return out

    @mcp.tool()
    def get_settings() -> dict:
        """Site settings: display name, tagline, location, title, description, open_to_work, maintenance mode."""
        with SessionLocal() as db:
            return settings_service.to_out(settings_service.get_settings(db)).model_dump(mode="json")

    @mcp.tool()
    def update_settings(changes: SettingsUpdate) -> dict:
        """Change site settings (only the fields you pass)."""
        data = changes.model_dump(exclude_unset=True)
        if not data:
            raise ValueError("No fields to change")
        with SessionLocal() as db:
            out = settings_service.to_out(settings_service.update_settings(db, data)).model_dump(mode="json")
        _refresh_cache()
        return out

    @mcp.tool()
    def get_sitemap() -> dict:
        """Every URL in the live sitemap (built from current content; drafts are excluded)."""
        with SessionLocal() as db:
            return {"sitemap": cfg.site_url.rstrip("/") + "/sitemap.xml", **sitemap_service.summary(db)}

    @mcp.tool()
    def refresh_sitemap() -> dict:
        """Regenerate the sitemap and notify search engines (IndexNow) and the edge cache. Call after publishing."""
        with SessionLocal() as db:
            info = sitemap_service.summary(db)
        info.pop("urls")
        return {"sitemap": info, "indexnow": sitemap_service.ping_indexnow(), "cache": cache_service.refresh()}

    return mcp


class McpApp:
    """ASGI app for /mcp: checks the API key, then hands the request to the MCP server.

    Built per app lifespan because a session manager can only be run once.
    """

    def __init__(self) -> None:
        self.server = build()
        self.asgi = self.server.streamable_http_app(
            streamable_http_path="/mcp",
            stateless_http=True,
            json_response=True,
            # Requests arrive through Traefik/Cloudflare with the public Host;
            # the API key is the access control, not the Host header.
            transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=False),
        )

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] == "http":
            auth = dict(scope["headers"]).get(b"authorization", b"").decode("latin-1")
            key = auth[7:].strip() if auth[:7].lower() == "bearer " else ""
            if not key or not await anyio.to_thread.run_sync(api_key_service.authenticate, key):
                body = json.dumps({"detail": "Invalid or missing API key, or MCP is turned off"}).encode()
                await send({
                    "type": "http.response.start",
                    "status": 401,
                    "headers": [
                        (b"content-type", b"application/json"),
                        (b"www-authenticate", b'Bearer realm="mcp"'),
                    ],
                })
                await send({"type": "http.response.body", "body": body})
                return
            scope = dict(scope, path="/mcp", raw_path=b"/mcp")
        await self.asgi(scope, receive, send)
