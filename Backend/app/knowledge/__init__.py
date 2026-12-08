"""Knowledge layer for the chat agent: embeddings, pgvector search, revision log.

main.py should call `ensure_vector_extension(engine)` before `init_db()` /
`create_all` (tables.py also issues it as a before_create DDL), then
`init_knowledge(engine)` after.

Note: `search` is deliberately not re-exported here; it would shadow the
`app.knowledge.search` submodule. Import it from `app.knowledge.search`.
"""
from app.knowledge.indexer import reindex_all, reindex_source
from app.knowledge.resume import resume_text
from app.knowledge.revisions import recent_changes
from app.knowledge.sections import get_section
from app.knowledge.startup import ensure_vector_extension, init_knowledge

__all__ = [
    "ensure_vector_extension",
    "get_section",
    "init_knowledge",
    "recent_changes",
    "reindex_all",
    "reindex_source",
    "resume_text",
]
