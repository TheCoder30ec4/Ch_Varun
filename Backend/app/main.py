"""Portfolio backend — FastAPI app entrypoint."""
import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings, validate_production
from app.database.core import engine, init_db
from app.knowledge.startup import ensure_vector_extension, init_knowledge
from app.mcp_server import McpApp
from app.services import cache_service, site_preview, storage_service
from app.controllers import (
    about_controller,
    analytics_controller,
    auth_controller,
    blog_images_controller,
    blogs_controller,
    cache_controller,
    chat_controller,
    contact_controller,
    experience_controller,
    mcp_admin_controller,
    settings_controller,
    sitemap_controller,
    testimonials_controller,
    works_controller,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    validate_production(settings)
    # Create application tables on startup (idempotent).
    ensure_vector_extension(engine)
    init_db()
    init_knowledge(engine)
    site_preview.backfill()
    mcp_app = McpApp()
    app.state.mcp = mcp_app
    async with mcp_app.server.session_manager.run():
        yield
    app.state.mcp = None


app = FastAPI(
    title="Ch Varun Portfolio API",
    version="0.1.0",
    description="Content management and analytics API for ch-varun.xyz",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Content writes must invalidate the edge cache, or the public site keeps
# serving the old snapshot until the nightly cron. Done as middleware so every
# write route is covered — including ones added later.
_CACHED_PREFIXES = ("/experiences", "/works", "/blogs", "/about", "/settings", "/testimonials")


@app.middleware("http")
async def refresh_cache_on_write(request: Request, call_next):
    response = await call_next(request)
    if (
        request.method in ("POST", "PUT", "PATCH", "DELETE")
        and response.status_code < 400
        and request.url.path.startswith(_CACHED_PREFIXES)
        # The refresh endpoint re-pulls the snapshot itself; don't recurse.
        and not request.url.path.endswith("/sitemap/regenerate")
    ):
        # Fire-and-forget: a slow/failed ping must not delay the admin's save.
        asyncio.get_running_loop().run_in_executor(None, cache_service.refresh)
    return response


app.include_router(auth_controller.router)
app.include_router(experience_controller.router)
app.include_router(works_controller.router)
app.include_router(blogs_controller.router)
app.include_router(blog_images_controller.router)
app.include_router(contact_controller.router)
app.include_router(analytics_controller.router)
app.include_router(settings_controller.router)
app.include_router(about_controller.router)
app.include_router(cache_controller.router)
app.include_router(testimonials_controller.router)
app.include_router(sitemap_controller.router)
app.include_router(chat_controller.router)
app.include_router(mcp_admin_controller.router)

# Uploaded images (see storage_service). Only the media/ subfolder is public.
app.mount("/media", StaticFiles(directory=storage_service.media_dir()), name="media")


class _McpDispatch:
    """Send /mcp and /mcp/ straight to the MCP app (no trailing-slash redirect, no FastAPI routing)."""

    def __init__(self, inner):
        self.inner = inner

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http" and scope["path"] in ("/mcp", "/mcp/"):
            mcp_app = getattr(app.state, "mcp", None)
            if mcp_app is not None:
                return await mcp_app(scope, receive, send)
        return await self.inner(scope, receive, send)


app.add_middleware(_McpDispatch)


@app.get("/health", tags=["meta"])
def health() -> dict:
    return {"status": "ok"}
