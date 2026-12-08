"""Background reindexing after content commits."""
from __future__ import annotations

import logging
import threading

log = logging.getLogger(__name__)

# Tests set this True to reindex inline instead of on a daemon thread.
SYNC = False


def _run(sources: set[tuple[str, str]]) -> None:
    from app.database.core import SessionLocal
    from app.knowledge.indexer import reindex_source

    try:
        with SessionLocal() as db:
            for source_type, source_id in sources:
                reindex_source(db, source_type, source_id)
    except Exception:  # noqa: BLE001 — never let indexing break a request
        log.exception("knowledge reindex failed for %s", sources)


def schedule_reindex(sources: set[tuple[str, str]]) -> None:
    if not sources:
        return
    if SYNC:
        _run(sources)
    else:
        threading.Thread(target=_run, args=(sources,), daemon=True).start()
