"""Read/update the singleton about-me row."""
from __future__ import annotations

import uuid

from sqlalchemy.orm import Session

from app.models.tables import AboutMe

# Fixed primary key so there is exactly one row.
ABOUT_ID = uuid.UUID("00000000-0000-0000-0000-000000000002")


def get_about(db: Session) -> AboutMe:
    """Return the about-me row, creating it with defaults on first access."""
    row = db.get(AboutMe, ABOUT_ID)
    if row is None:
        row = AboutMe(id=ABOUT_ID)
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def update_about(db: Session, changes: dict) -> AboutMe:
    """Apply a partial update (only keys present in `changes`)."""
    row = get_about(db)
    for key, value in changes.items():
        setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return row
