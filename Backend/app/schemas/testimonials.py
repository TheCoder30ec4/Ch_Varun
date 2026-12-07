"""Testimonial request/response schemas."""
from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _https(v: str | None) -> str | None:
    if v is not None and not (v.startswith("https://") and len(v) > len("https://")):
        raise ValueError("must be an https:// URL")
    return v


class TestimonialIn(BaseModel):
    __test__ = False  # not a pytest class

    name: str = Field(min_length=1, max_length=120)
    role: str | None = Field(default=None, max_length=160)
    company: str | None = Field(default=None, max_length=160)
    quote: str = Field(min_length=1, max_length=1200)
    avatar_url: str | None = Field(default=None, max_length=700)
    link_url: str | None = Field(default=None, max_length=700)
    sort_order: int = 0
    published: bool = False

    @field_validator("avatar_url")
    @classmethod
    def _avatar(cls, v: str | None) -> str | None:
        if v is not None and v.startswith("/blog-images/"):
            rest = v[len("/blog-images/"):]
            if rest and not any(c in rest for c in "/?#\\") and ".." not in rest:
                return v
            raise ValueError("invalid /blog-images/ path")
        return _https(v)

    @field_validator("link_url")
    @classmethod
    def _link(cls, v: str | None) -> str | None:
        return _https(v)


class Testimonial(TestimonialIn):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    created_at: datetime
    updated_at: datetime
