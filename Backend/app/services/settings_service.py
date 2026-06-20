"""Read/update the singleton site settings row."""
from __future__ import annotations

import uuid

from sqlalchemy.orm import Session

from app.models.tables import SiteSettings
from app.schemas.settings import SettingsOut

# Fixed primary key so there is exactly one settings row.
SETTINGS_ID = uuid.UUID("00000000-0000-0000-0000-000000000001")


def to_out(row: SiteSettings) -> SettingsOut:
    """Serialize the row, deriving the public resume URL from the filename."""
    out = SettingsOut.model_validate(row)
    out.resume_url = f"/settings/resume/file" if row.resume_filename else None
    return out


def get_settings(db: Session) -> SiteSettings:
    """Return the settings row, creating it with defaults on first access."""
    row = db.get(SiteSettings, SETTINGS_ID)
    if row is None:
        row = SiteSettings(id=SETTINGS_ID)
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def update_settings(db: Session, changes: dict) -> SiteSettings:
    """Apply a partial update (only keys present in `changes`)."""
    row = get_settings(db)
    for key, value in changes.items():
        setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return row
