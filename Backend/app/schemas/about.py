"""Schemas for the about-me singleton (content + photo)."""
from __future__ import annotations

from pydantic import BaseModel, ConfigDict


class AboutUpdate(BaseModel):
    content: str | None = None


class AboutOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    content: str = ""
    photo: str | None = None
