"""Portfolio backend — FastAPI app entrypoint."""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database.core import init_db
from app.controllers import (
    about_controller,
    analytics_controller,
    auth_controller,
    blog_images_controller,
    blogs_controller,
    cache_controller,
    contact_controller,
    experience_controller,
    settings_controller,
    works_controller,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create application tables on startup (idempotent).
    init_db()
    yield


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


@app.get("/health", tags=["meta"])
def health() -> dict:
    return {"status": "ok"}
