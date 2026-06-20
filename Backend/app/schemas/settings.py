"""Schemas for site/profile settings (a single document)."""
from __future__ import annotations

from pydantic import BaseModel, ConfigDict


class SettingsBase(BaseModel):
    # Profile
    display_name: str = ""
    tagline: str = ""
    location: str = ""
    # Site config
    site_title: str = ""
    site_description: str = ""
    open_to_work: bool = True
    show_blog_count: bool = True
    maintenance_mode: bool = False
    maintenance_message: str = "We're currently updating the site. Please check back shortly."


class SettingsUpdate(BaseModel):
    """All fields optional — only the provided ones are changed."""

    display_name: str | None = None
    tagline: str | None = None
    location: str | None = None
    site_title: str | None = None
    site_description: str | None = None
    open_to_work: bool | None = None
    show_blog_count: bool | None = None
    maintenance_mode: bool | None = None
    maintenance_message: str | None = None


class SettingsOut(SettingsBase):
    model_config = ConfigDict(from_attributes=True)

    # Public URL to the uploaded resume, or None if none uploaded.
    resume_url: str | None = None
