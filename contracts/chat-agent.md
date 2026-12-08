# Contract: site chat agent (Deep Agent + RAG + change history)

Replaces the never-deployed Cloudflare chat Worker. The backend answers visitor
questions about Varun with a LangChain Deep Agent (`deepagents`) that streams its
answer and pulls facts from a pgvector index of the live site content and the
uploaded resume PDF, plus a revision log of what changed on the site and when.

Settings already exist in `Backend/app/config.py` (do not rename):
`llm_base_url, llm_api_key, llm_model (qwen3:14b), llm_timeout_s (300),
cf_access_client_id, cf_access_client_secret, embedding_backend ("fastembed"|"fake"),
embedding_model (BAAI/bge-small-en-v1.5), embedding_dim (384), embedding_cache_dir`.
Dependencies already in `Backend/pyproject.toml`: deepagents, langchain-openai,
fastembed, pypdf, pgvector.

## 1. Knowledge layer — package `Backend/app/knowledge/` (owner: knowledge agent)

Tables (add to `app/models/tables.py`):

- `KnowledgeChunk` (`knowledge_chunks`): id uuid pk; `source_type` str(20) indexed —
  one of `about|experience|work|blog|testimonial|settings|resume`; `source_id` str(200)
  (slug or row id; `"resume"` for the resume); `title` str(300); `content` Text;
  `embedding` `pgvector.sqlalchemy.Vector(settings.embedding_dim)`; `source_updated_at`
  timestamptz (the source row's `updated_at`; resume: file mtime); `indexed_at` timestamptz.
- `ContentRevision` (`content_revisions`): id uuid pk; `entity_type` str(20) indexed (same
  vocabulary as source_type, minus resume; resume uploads are recorded as
  `entity_type="resume"`); `entity_id` str(200); `entity_label` str(300) (title/role/company);
  `action` str(10) `created|updated|deleted`; `changed_fields` JSON list[str];
  `summary` Text (human readable, e.g. `title: "Intern" → "Software Engineer"; description
  edited (412 → 530 chars)`); `changed_at` timestamptz indexed.

Public functions (sync, take a SQLAlchemy `Session`):

```python
# app/knowledge/embedder.py
def embed(texts: list[str]) -> list[list[float]]        # fastembed singleton or fake backend
# app/knowledge/indexer.py
def reindex_all(db) -> int                               # returns chunk count
def reindex_source(db, source_type: str, source_id: str) -> None   # deleted source -> remove chunks
# app/knowledge/search.py
def search(db, query: str, k: int = 6, source_types: list[str] | None = None) -> list[dict]
    # dict: source_type, source_id, title, content, source_updated_at (ISO str), score (float, higher=better)
def get_section(db, name: str) -> dict
    # name in about|experience|works|blogs|testimonials|settings; returns
    # {"section": name, "updated_at": ISO|None, "items": [ {...current fields..., "updated_at": ISO} ]}
    # blogs: published only; testimonials: published only.
def recent_changes(db, section: str | None = None, days: int | None = None, limit: int = 20) -> list[dict]
    # dict: entity_type, entity_id, entity_label, action, changed_fields, summary, changed_at (ISO)
def resume_text(db) -> str | None                        # full text of the uploaded resume PDF
# app/knowledge/startup.py
def init_knowledge(engine) -> None
    # CREATE EXTENSION IF NOT EXISTS vector (before create_all is fine to call again),
    # registers SQLAlchemy listeners, starts a daemon thread that reindexes when the
    # chunk table is empty or older than the newest source updated_at.
```

Change tracking: SQLAlchemy session listeners (`before_flush`) on AboutMe, Experience,
Work, Blog, Testimonial, SiteSettings write a `ContentRevision` for inserts, updates (only
real column changes; ignore `updated_at`) and deletes, and remember the touched sources;
`after_commit` schedules `reindex_source` for them on a background thread with its own
session (never block the request). Resume upload/replace (settings `resume_filename`
change) records an `entity_type="resume"` revision and reindexes the resume.

Chunking: one chunk per experience/work/testimonial/blog-section; blogs and the resume
split ~900 chars with 150 overlap; each chunk's text starts with a header line such as
`[experience] Software Engineer @ HashedIn by Deloitte (2025–Present)` so retrieval
results are self-describing.

## 2. Agent + endpoint — packages `Backend/app/llm/`, `Backend/app/agent/` (owner: agent agent)

```python
# app/llm/client.py  — the ONLY place LLM clients are built
def get_chat_model(session_id: str | None = None, end_user: str | None = None) -> ChatOpenAI
    # base_url=settings.llm_base_url, api_key=settings.llm_api_key, model=settings.llm_model,
    # timeout=settings.llm_timeout_s, max_retries=2, streaming=True,
    # stream_usage=True, default_headers={"CF-Access-Client-Id", "CF-Access-Client-Secret",
    # "X-Session-Id" (if given), "X-End-User" (if given)}
def llm_configured() -> bool
```

Tools (LangChain tools wrapping section 1; each opens its own `SessionLocal()`):
`search_portfolio(query, sections=None)`, `get_section(name)`,
`recent_site_changes(section=None, days=None)`, `read_resume()`.

`app/agent/agent.py`: `build_agent(session_id, end_user)` → `deepagents.create_deep_agent(
model=get_chat_model(...), tools=[...], system_prompt=...)`.

### HTTP: `POST /chat`

Request JSON: `{"session_id": str (≤80), "messages": [{"role": "user"|"assistant", "content": str (≤2000)}]}`
(≤20 messages, last must be `user`). Rate limited per IP via `app.services.rate_limit`.

Response: `text/event-stream`, one JSON object per `data:` line, blank line between events:

```
data: {"type":"status","text":"Looking through his experience…"}   # optional, when a tool starts
data: {"type":"delta","text":"He works at "}                           # answer text, in order
data: {"type":"done"}                                                   # always last on success
data: {"type":"error","message":"…"}                                    # instead of done on failure
```

Never stream reasoning: strip `<think>…</think>` blocks (qwen3 emits them), including
blocks split across chunks. When the LLM is not configured or the gateway fails, send a
single `error` event whose message points visitors to varun30ec4@gmail.com.
Both turns are stored as `ChatMessage` rows (session_id, role, content, ip).

## 3. Frontend — `src/lib/chat.ts`, `src/components/ui/pixel-chat.tsx` (owner: frontend agent)

`streamChat(history, { onDelta, onStatus, signal }) : Promise<void>` POSTs the body above to
`VITE_CHAT_URL` if set, else `${API BASE}/chat` (same base as `src/lib/api.ts`), parses the SSE
stream (fetch + ReadableStream; handle events split across reads), calls `onDelta` for
`delta`, `onStatus` for `status`, throws on `error` with its message. pixel-chat renders the bot
reply growing as deltas arrive, shows the latest status line while waiting, and keeps
the existing fallback text on network failure.
