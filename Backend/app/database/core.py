"""Database engine, session factory, and declarative base."""
from collections.abc import Generator

from psycopg.pq import TransactionStatus
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker, Session

from app.config import settings

engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


@event.listens_for(engine, "reset")
def _clean_dirty_connection(dbapi_connection, connection_record, reset_state):
    """A request aborted mid-query (client disconnect, dev reload) can return a
    connection whose transaction status is still ACTIVE. The default
    rollback-only reset leaves it dirty, and the next checkout's pre-ping then
    fails with "can't change 'autocommit' now". Cancel the in-flight query and
    roll back; if that fails, drop the connection instead of re-pooling it.
    """
    try:
        if dbapi_connection.info.transaction_status == TransactionStatus.ACTIVE:
            dbapi_connection.cancel_safe()
        dbapi_connection.rollback()
    except Exception:  # noqa: BLE001 — a fresh connection beats a broken one
        connection_record.invalidate()


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency — yields a session and always closes it."""
    db = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


# Columns added to tables that may already exist in a deployed DB.
# create_all() only creates missing tables, never alters existing ones, so
# new columns need an explicit ADD COLUMN IF NOT EXISTS here.
_NEW_COLUMNS = [
    ("works", "image", "VARCHAR(500)"),
    ("experiences", "location", "VARCHAR(160)"),
    ("experiences", "industry", "VARCHAR(160)"),
    ("experiences", "website", "VARCHAR(500)"),
    ("page_views", "ip", "VARCHAR(45)"),
    ("page_views", "city", "VARCHAR(120)"),
    ("page_views", "region", "VARCHAR(120)"),
    ("page_views", "timezone", "VARCHAR(80)"),
    ("page_views", "isp", "VARCHAR(200)"),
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
