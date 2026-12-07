# Portfolio Backend

FastAPI backend for **ch-varun.xyz** — manage experience, works, and blogs,
and collect analytics.

## Stack

- **FastAPI** + Uvicorn
- **PostgreSQL 16** (via Docker)
- **SQLAlchemy 2** ORM
- **TOTP auth** (Microsoft / Google Authenticator) + JWT for write endpoints

## Quick start (Docker — everything)

```bash
cp .env.example .env

# 1. Enrol your authenticator app (prints a secret + QR to scan)
uv run python -m app.auth.totp_setup
#   → paste the printed ADMIN_TOTP_SECRET into .env
#   → also set a real JWT_SECRET:  python -c "import secrets; print(secrets.token_urlsafe(48))"

# 2. Boot Postgres + the API
docker compose up --build

# 3. (optional) seed starter content
docker compose exec api python -m app.seed
```

API: <http://localhost:8000>  ·  Docs: <http://localhost:8000/docs>

## Local dev (API outside Docker, DB in Docker)

```bash
uv sync
docker compose up -d db            # just Postgres
uv run python -m app.seed          # creates tables + data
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
| Testimonials | `GET /testimonials` (published only) | `GET ?include_unpublished=true` · `POST` · `PUT /{id}` · `DELETE /{id}` |
| Sitemap    | `GET /sitemap.xml`, `/sitemaps/{pages,blogs,experience}.xml`, `/{INDEXNOW_KEY}.txt` | `POST /settings/sitemap/regenerate` (IndexNow ping, TOTP step-up) |
| Analytics  | `POST /analytics/collect`      | `GET /analytics/summary`                 |

## Tests

Tests need Postgres with pgvector. Throwaway container on port 55432:

```bash
docker run -d --name orch-pgtest -e POSTGRES_USER=portfolio -e POSTGRES_PASSWORD=portfolio \
  -e POSTGRES_DB=portfolio -p 55432:5432 pgvector/pgvector:pg16
DATABASE_URL=postgresql+psycopg://portfolio:portfolio@localhost:55432/portfolio uv run pytest -q
```

The suite creates and uses a separate `portfolio_test` database.

## Configuration

See `.env.example`. Key vars: `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_TOTP_SECRET`,
`JWT_SECRET`, `CORS_ORIGINS`, and `ENV`.

`ENV=production` makes startup fail unless `JWT_SECRET` is non-default and at
least 32 characters and `ADMIN_TOTP_SECRET` is set. `ADMIN_EMAIL` has no default.

Sitemaps are not written to disk (`SITEMAP_DIR` is gone); they are rendered from
the DB. `POST /settings/sitemap/regenerate` only pings IndexNow and returns
`{"indexnow": "sent" | "skipped"}`.

Rate limits (per client IP, in-memory, per process): `POST /auth/login` 5/min,
`POST /contact` 3/10 min, `POST /analytics/collect` 60/min; 429 when exceeded.

### Removing old vector data

If this database previously used embeddings, run once in the Supabase SQL editor:

```sql
DROP TABLE IF EXISTS embeddings;
DROP EXTENSION IF EXISTS vector;
```
