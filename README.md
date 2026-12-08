# Ch-Varun.xyz

Personal portfolio and blog. React/Vite frontend (prerendered for SEO) with a FastAPI + Postgres (pgvector) backend, deployed with Coolify behind a Cloudflare Tunnel.

## Layout

```
Backend/                    FastAPI app, Dockerfile, docker-compose.yml (local DB)
Frontend/Ch-Varun.xyz/      React + TypeScript + Vite, Dockerfile, nginx.conf
docker-compose.coolify.yml  Production stack (web, api, db) for Coolify
.github/workflows/          ci.yml (tests/build), deploy.yml (Coolify deploy)
docs/                       DEPLOY.md, seo.md, design-audit.md
```

## Local development

Backend (needs Python via `uv`, and Postgres):
```bash
cd Backend
cp .env.example .env            # fill in values
docker compose up -d db         # local Postgres, see Backend/docker-compose.yml
uv sync
uv run python -m app.seed       # creates tables + data
uv run uvicorn app.main:app --reload
uv run pytest -q
```
More in `Backend/README.md`.

Frontend:
```bash
cd Frontend/Ch-Varun.xyz
npm ci
VITE_API_URL=http://localhost:8000 npm run dev
npm run lint
npm run build                   # tsc, vite build, prerender
```

## CI and deploy

- `ci` runs on pull requests and pushes to `master`: backend tests, frontend lint/build, Docker image builds.
- `deploy` runs after `ci` succeeds on a `master` push (or manually with `gh workflow run deploy`). It calls the Coolify deploy API, waits for health, then smoke-tests the site. Merging to `master` is the deploy approval.
- Required GitHub config: secrets `COOLIFY_TOKEN`, `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET`; variables `COOLIFY_URL`, `COOLIFY_RESOURCE_UUID`.

## Docs

- [docs/DEPLOY.md](docs/DEPLOY.md): Coolify, Cloudflare, GitHub setup, rollback, backups
- [docs/seo.md](docs/seo.md): sitemaps, Google Search Console, IndexNow
- [docs/design-audit.md](docs/design-audit.md): design audit notes
