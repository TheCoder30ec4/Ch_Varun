# Portfolio Backend

FastAPI backend for **ch-varun.xyz** — manage experience, works, and blogs,
collect analytics, and store content embeddings in **pgvector** for a future
RAG agent.

## Stack

- **FastAPI** + Uvicorn
- **PostgreSQL 16 + pgvector** (via Docker, `pgvector/pgvector:pg16`)
- **SQLAlchemy 2** ORM
- **sentence-transformers** (`all-MiniLM-L6-v2`, 384-dim) — open-source, free, runs locally
- **TOTP auth** (Microsoft / Google Authenticator) + JWT for write endpoints

## Quick start (Docker — everything)

```bash
cp .env.example .env

# 1. Enrol your authenticator app (prints a secret + QR to scan)
uv run python -m app.auth.totp_setup
#   → paste the printed ADMIN_TOTP_SECRET into .env
#   → also set a real JWT_SECRET:  python -c "import secrets; print(secrets.token_urlsafe(48))"

# 2. Boot Postgres (pgvector) + the API
docker compose up --build

# 3. (optional) seed starter content + embeddings
docker compose exec api python -m app.seed
```

API: <http://localhost:8000>  ·  Docs: <http://localhost:8000/docs>

## Local dev (API outside Docker, DB in Docker)

```bash
uv sync
docker compose up -d db            # just Postgres
uv run python -m app.seed          # creates extension + tables + data
uv run uvicorn app.main:app --reload
```

## Auth flow

1. `python -m app.auth.totp_setup` once → scan QR with your authenticator app.
2. `POST /auth/login` with `{ "email": "<admin>", "code": "123456" }` → returns a JWT.
3. Send `Authorization: Bearer <jwt>` on all create/update/delete calls.

Reads (`GET`) are public. Writes require the JWT.

## Endpoints

| Area       | Public                         | Admin (JWT)                              |
|------------|--------------------------------|------------------------------------------|
| Auth       | `POST /auth/login`             | —                                        |
| Experience | `GET /experiences`, `/{slug}`  | `POST` · `PUT /{id}` · `DELETE /{id}`    |
| Works      | `GET /works`, `/{slug}`        | `POST` · `PUT /{id}` · `DELETE /{id}`    |
| Blogs      | `GET /blogs`, `/{slug}`        | `POST` · `PUT /{id}` · `DELETE /{id}`    |
| Analytics  | `POST /analytics/collect`      | `GET /analytics/summary`                 |

## RAG store

Every create/update of an experience/work/blog re-embeds its text into the
`embeddings` table (`source_type`, `source_id`, `chunk_index`, `content`,
`embedding vector(384)`), indexed with an HNSW cosine index. A future RAG agent
queries this one table:

```sql
SELECT content, source_type, source_id
FROM embeddings
ORDER BY embedding <=> :query_vector   -- cosine distance
LIMIT 5;
```

Generate the query vector with `app.embeddings.service.embed_texts([query])`.

## Configuration

See `.env.example`. Key vars: `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_TOTP_SECRET`,
`JWT_SECRET`, `CORS_ORIGINS`, `EMBEDDING_MODEL` / `EMBEDDING_DIM`.

> If you change `EMBEDDING_DIM`, drop the `embeddings` table (the vector column
> dimension is fixed at table creation) and re-seed.
