"""Request/response schemas for content endpoints."""
from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

SLUG_PATTERN = r"^[a-z0-9]+(-[a-z0-9]+)*$"


# ── Experience ──
class ExperienceProject(BaseModel):
    name: str
    description: str


class ExperienceBase(BaseModel):
    slug: str = Field(min_length=1, max_length=160, pattern=SLUG_PATTERN)
    year: str
    title: str
    role: str
    logo: str | None = None
    image: str | None = None
    location: str | None = None
    industry: str | None = None
    website: str | None = None
    description: str | None = None
    projects: list[ExperienceProject] = Field(default_factory=list)
    sort_order: int = 0


class ExperienceCreate(ExperienceBase):
    pass


class ExperienceUpdate(BaseModel):
    slug: str | None = Field(default=None, min_length=1, max_length=200, pattern=SLUG_PATTERN)
    year: str | None = None
    title: str | None = None
    role: str | None = None
    logo: str | None = None
    image: str | None = None
    location: str | None = None
    industry: str | None = None
    website: str | None = None
    description: str | None = None
    projects: list[ExperienceProject] | None = None
    sort_order: int | None = None


class ExperienceOut(ExperienceBase):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime


# ── Work ──
class WorkBase(BaseModel):
    slug: str = Field(min_length=1, max_length=160, pattern=SLUG_PATTERN)
    title: str
    role: str
    description: str | None = None
    bullets: list[str] = Field(default_factory=list)
    tags: list[str] = Field(default_factory=list)
    link: str | None = None
    image: str | None = None
    sort_order: int = 0


class WorkCreate(WorkBase):
    pass


class WorkUpdate(BaseModel):
    slug: str | None = Field(default=None, min_length=1, max_length=200, pattern=SLUG_PATTERN)
    title: str | None = None
    role: str | None = None
    description: str | None = None
    bullets: list[str] | None = None
    tags: list[str] | None = None
    link: str | None = None
    image: str | None = None
    sort_order: int | None = None


class WorkOut(WorkBase):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime


# ── Blog ──
class BlogBase(BaseModel):
    slug: str = Field(min_length=1, max_length=200, pattern=SLUG_PATTERN)
    title: str
    excerpt: str | None = None
    tags: list[str] = Field(default_factory=list)
    reading: str | None = None
    category: str | None = None
    image: str | None = None
    content: str = ""
    date_published: datetime | None = None
    published: bool = True


class BlogCreate(BlogBase):
    pass


class BlogUpdate(BaseModel):
    slug: str | None = Field(default=None, min_length=1, max_length=200, pattern=SLUG_PATTERN)
    title: str | None = None
    excerpt: str | None = None
    tags: list[str] | None = None
    reading: str | None = None
    category: str | None = None
    image: str | None = None
    content: str | None = None
    date_published: datetime | None = None
    published: bool | None = None


class BlogOut(BlogBase):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime
