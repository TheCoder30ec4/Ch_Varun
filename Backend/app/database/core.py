"""Database engine, session factory, and declarative base."""
from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker, Session

from app.config import settings

engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency — yields a session and always closes it."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Columns added to tables that may already exist in a deployed DB.
# create_all() only creates missing tables, never alters existing ones, so
# new columns need an explicit ADD COLUMN IF NOT EXISTS here.
_NEW_COLUMNS = [
    ("works", "image", "VARCHAR(500)"),
]


def init_db() -> None:
    """Create all application tables if they do not exist.

    Safe to call on every startup because create_all is idempotent.
    """
    # Import models so they're registered on Base.metadata before create_all.
    from app.models import tables  # noqa: F401

    Base.metadata.create_all(bind=engine)

    with engine.begin() as conn:
        for table, column, coltype in _NEW_COLUMNS:
            conn.execute(text(f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS {column} {coltype}"))
