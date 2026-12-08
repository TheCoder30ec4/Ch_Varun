# Deploy runbook

Self-hosted Coolify, exposed through a Cloudflare Tunnel. One Coolify "Docker Compose" resource (`docker-compose.coolify.yml`) runs `web`, `api` and `db`. GitHub Actions triggers deploys after CI passes.

Secrets are referred to by name only. Never paste values into issues, commits or logs.

## 1. Architecture

```
Browser -> Cloudflare (TLS, DNS) -> Tunnel -> cloudflared (container on your machine)
        -> coolify-proxy (Traefik, :80) -> by Host header:
             ch-varun.xyz, www.ch-varun.xyz -> web (nginx :80) --/sitemap.xml, /sitemaps/*--> api
             api.ch-varun.xyz               -> api (uvicorn :8000) -> db (pgvector :5432)

GitHub push to master -> workflow `ci` -> (success) workflow `deploy`
        -> $COOLIFY_URL/api/v1/deploy -> poll /api/v1/deployments/<uuid> until finished -> smoke tests
```

Volumes: `pgdata` (database), `uploads` (api uploads), `hf_cache` (Hugging Face model cache).

## 2. Cloudflare

### 2.1 Remove the old Pages binding first
1. Cloudflare dashboard -> Workers & Pages -> the Pages project -> Custom domains.
2. Remove `ch-varun.xyz` and `www.ch-varun.xyz`.
3. DNS -> delete any leftover `CNAME` records for `ch-varun.xyz`, `www`, `api` that point to `*.pages.dev`. If you skip this, adding tunnel hostnames fails with a DNS conflict.

### 2.2 Tunnel public hostnames
1. Zero Trust -> Networks -> Tunnels -> your tunnel -> Public Hostname -> Add.
2. Add three hostnames, all with Type `HTTP` and URL `coolify-proxy:80`:
   - `ch-varun.xyz`
   - `www.ch-varun.xyz`
   - `api.ch-varun.xyz`
3. Cloudflare creates the proxied CNAME records automatically.

Check the URL is reachable from the tunnel: `cloudflared` and `coolify-proxy` must share a Docker network.
```bash
docker network ls                                  # find the network coolify-proxy is on (usually "coolify")
docker inspect cloudflared --format '{{json .NetworkSettings.Networks}}' | head -c 300
docker exec cloudflared wget -qO- http://coolify-proxy:80 || echo unreachable
```
A `404 page not found` from Traefik means reachable (no router yet). `unreachable` means attach cloudflared to Coolify's network (`docker network connect coolify cloudflared`, or add the network in its compose file). If you cannot use the name, use the container IP or `http://host.docker.internal:80` instead.

### 2.3 SSL/TLS
- SSL/TLS -> Overview -> mode **Full**. Edge to visitor is always HTTPS. Inside the tunnel the origin hop is plain HTTP to Traefik, which is encrypted by the tunnel itself.
- "Flexible" and "Full" both work with a tunnel because traffic never uses the public origin path. Recommended: **Full**, so it stays correct if you later add a direct origin. Do not use "Full (strict)" unless Traefik has a valid cert.
- SSL/TLS -> Edge Certificates -> turn on **Always Use HTTPS**.
- Keep `COOKIE_SECURE=true`; the API sees HTTPS through proxy headers.

## 3. Coolify

### 3.1 Create the resource
1. Projects -> your project -> New Resource -> Docker Compose (from a GitHub repo; connect the GitHub App or deploy key first).
2. Repository: this repo. Branch: `master`. Build pack: Docker Compose. Compose file location: `/docker-compose.coolify.yml`.
3. Save, then open Configuration.

### 3.2 Domains
In the service list under Domains:
- `web`: `https://ch-varun.xyz,https://www.ch-varun.xyz`
- `api`: `https://api.ch-varun.xyz`

`db` gets no domain. The compose file has no host ports.

### 3.3 Environment variables
Set under Environment Variables. Names only below. Anything marked secret: generate and paste in the Coolify UI, never in git.

**Shared (db and api)**

| Name | Purpose |
|---|---|
| `POSTGRES_USER` | DB user. Pick any, e.g. `portfolio`. |
| `POSTGRES_PASSWORD` | Secret. `openssl rand -hex 24` |
| `POSTGRES_DB` | DB name, e.g. `portfolio`. |

`DATABASE_URL` is assembled in the compose file from these. Do not set it.

**api**

| Name | Purpose |
|---|---|
| `JWT_SECRET` | Secret, at least 32 chars, signs tokens. `openssl rand -hex 32` |
| `ADMIN_EMAIL` | The single admin login email. |
| `ADMIN_TOTP_SECRET` | Secret, base32. `python3 -c "import pyotp;print(pyotp.random_base32())"` or `head -c 20 /dev/urandom \| base32`. Must be non-empty in production. |
| `CORS_ORIGINS` | Default `https://ch-varun.xyz,https://www.ch-varun.xyz`. Override only if domains change. |
| `COOKIE_SECURE` | Default `true`. |
| `COOKIE_SAMESITE` | Default `lax` (apex and api subdomain are same-site). |
| `COOKIE_DOMAIN` | Leave empty (host-only cookie on the api host). |
| `SITE_URL` | Default `https://ch-varun.xyz`. Used in sitemaps. |
| `CONTACT_RECIPIENT_EMAIL` | Where contact form mail goes. |
| `SMTP_HOST` | e.g. `smtp.gmail.com` |
| `SMTP_PORT` | Default `587`. |
| `SMTP_USERNAME` | SMTP login. |
| `SMTP_PASSWORD` | Secret. For Gmail use an app password. |
| `SMTP_FROM_EMAIL` | Sender address. |
| `SMTP_FROM_NAME` | Sender display name. |
| `SMTP_USE_TLS` | Default `true` (port 587, STARTTLS). |
| `SMTP_USE_SSL` | Default `false`. `true` only for port 465; then set `SMTP_USE_TLS=false`. |
| `INDEXNOW_KEY` | Optional. Hex string, `openssl rand -hex 16`. Serves `/<key>.txt` for IndexNow. See `docs/seo.md`. |

Fixed in the compose file (do not set): `ENV=production`, `UPLOAD_DIR=/app/uploads`.

**web (build variables)**

In Coolify tick **Build Variable** (and untick "Available at runtime" if offered) for these. They are baked in at build time, so changing them needs a redeploy.

| Name | Purpose |
|---|---|
| `VITE_API_URL` | Required. `https://api.ch-varun.xyz`. The build fails if empty. |
| `VITE_SENTRY_DSN` | Optional Sentry DSN for the browser. |
| `VITE_GA_MEASUREMENT_ID` | Optional GA4 measurement ID (`G-XXXXXXXXXX`). Blank means no Google script is ever loaded. See below. |
| `SENTRY_AUTH_TOKEN` | Optional secret, build variable. Uploads source maps only when set. |

**Google Analytics 4 (`VITE_GA_MEASUREMENT_ID`)**

1. In GA Admin > Data streams, open the web stream for `https://ch-varun.xyz` and copy the Measurement ID (`G-...`).
2. In Coolify, open the Ch_Varun resource > Environment Variables, add `VITE_GA_MEASUREMENT_ID` with that value and tick **Build Variable**. It belongs to the `web` service only.
3. Redeploy the resource. The ID is inlined at build time, so a restart is not enough.
4. Check: accept the cookie banner on the site and confirm `gtag/js?id=G-...` and a `collect` request in the Network tab. Without consent nothing from Google is requested.

### 3.4 Turn off Coolify auto-deploy
Configuration -> General (or Advanced) -> disable **Auto Deploy** / "Automatic deployment on push". Also remove any Coolify-created webhook from the repo (GitHub -> Settings -> Webhooks) if you used a manual webhook. Then only the GitHub Actions workflow deploys, and only after CI passes.

### 3.5 API token and UUID
1. Coolify -> Keys & Tokens -> API tokens -> Create. Permission: **Deploy**; **read** is recommended. With `read` the workflow polls `GET /api/v1/deployments/<uuid>` to wait for the new containers. Without it (HTTP 401/403 or no `deployment_uuid`) the workflow prints a warning and falls back to waiting for `/health` and the homepage. Copy the token once; it is shown once. If the API is disabled: Settings -> Configuration -> Advanced -> enable API.
2. Open the resource; the UUID is in the URL (`/project/<p>/environment/<e>/application/<UUID>` or `/service/<UUID>`) and on the resource page.
3. `COOLIFY_URL` is the URL where Coolify is reachable **from GitHub runners**, e.g. `https://coolify.example.com`. Add a tunnel public hostname for it (section 2.2, pointing at Coolify's own port, usually `http://coolify:8080`). It **must** be protected by Cloudflare Access (section 3.6); never expose the Coolify API publicly without it. A LAN-only URL will not work from GitHub-hosted runners.

### 3.6 Protect the Coolify API with Cloudflare Access
1. Zero Trust -> Access -> Service Auth -> Create Service Token. Name it `github-actions-deploy`, pick a duration, and copy the Client ID and Client Secret now (the secret is shown once).
2. Zero Trust -> Access -> Applications -> Add an application -> Self-hosted. Domain: the Coolify hostname (the host of `COOLIFY_URL`).
3. Add policy 1: Action **Service Auth**, Include -> Service Token -> `github-actions-deploy`.
4. Optional policy 2, so the dashboard still works in a browser: Action **Allow**, Include -> Emails -> your email. Do not add an allow-everyone policy.
5. Verify (replace the host; keep the values in your shell only, never commit them):
```bash
curl -i https://<coolify-host>/api/v1/deploy        # expect 302 or 403 (blocked by Access)
curl -i https://<coolify-host>/api/v1/deploy \
  -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \
  -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET"   # expect 401 from Coolify (no Bearer token): Access let it through
```
6. Expiry and rotation: the token expires after the duration you chose (Access -> Service Auth shows the date). Before then, refresh or recreate it, re-run `gh secret set CF_ACCESS_CLIENT_ID` and `gh secret set CF_ACCESS_CLIENT_SECRET`, then `gh workflow run deploy` to confirm. An expired token shows up as 302/403 in the deploy workflow.

## 4. GitHub

Repo is private on the free plan: no required reviewers. Merging to `master` is the deploy approval. The workflow uses `environment: production`; GitHub creates it on first run, and it works without reviewers.

```bash
gh secret set COOLIFY_TOKEN                     # prompts for value; do not pass it on the command line
gh secret set CF_ACCESS_CLIENT_ID               # Cloudflare Access service token (section 3.6)
gh secret set CF_ACCESS_CLIENT_SECRET
gh variable set COOLIFY_URL                     # prompts, e.g. https://coolify.example.com
gh variable set COOLIFY_RESOURCE_UUID           # prompts
gh secret set SENTRY_AUTH_TOKEN                 # optional, only if CI uses it
```

If you later want a manual approval gate, add required reviewers to the `production` environment (needs a paid plan for private repos).

## 5. First deploy

The deploy workflow triggers Coolify, reads `deployment_uuid` from the response, then polls `/api/v1/deployments/<uuid>` every 10s for up to 15 minutes. `finished` moves on to the smoke test; `failed` or `cancelled*` fails the job. If the token lacks read permission, it falls back to sleeping 60s then polling `/health` and `/` (about 11 minutes).

```bash
gh workflow run deploy
gh run watch
```
1. Coolify builds `web` (Vite + prerender) and `api`, starts `db`, `api`, `web`.
2. Tables are created by `create_all` on API startup. No migration step.
3. First API boot downloads the Hugging Face model into `hf_cache`; allow several extra minutes. Later boots reuse it.
4. Check: `curl -i https://api.ch-varun.xyz/health` and `curl -i https://ch-varun.xyz/healthz`.
5. Admin login: add the `ADMIN_TOTP_SECRET` value to an authenticator app (manual entry, "time based"), then sign in at the site's admin page with `ADMIN_EMAIL` and the 6-digit code.

### The first build runs with the API down
The web image is built before `api` exists, so the prerender step cannot reach it and falls back to static data. Blog and experience pages are then not prerendered. After the API is up and has content, **redeploy** (`gh workflow run deploy`) so they are prerendered. Redeploy again after publishing new posts so they get static pages. (Sitemaps are served live by the API and update without a redeploy.)

### Web server behaviour (nginx)
- Prerendered routes (`/`, `/blogs/`, `/blog/<slug>`, `/experience/<slug>`) and real files return 200.
- Client-only routes (`/about`, `/experience`, `/works`, `/testimonials`, `/contact`, `/privacy`, `/admin/*`) return the SPA shell with 200. Keep this list in `Frontend/Ch-Varun.xyz/nginx.conf` in sync with `src/App.tsx`.
- Any `/blog/<x>` or `/experience/<x>` that is not prerendered also returns 200: the SPA decides whether the slug exists and renders its own NotFound. This is a deliberate trade-off, so a deleted post is a soft 404 until the next redeploy.
- Every other unknown path returns the SPA shell with HTTP 404.
- Security headers live in one file, `Frontend/Ch-Varun.xyz/nginx/security-headers.conf`, included in every location (including `/assets/`).
- CSP is enforcing (`Content-Security-Policy`). A Playwright sweep of the main pages plus the chat bubble showed zero violations. Adding a new third-party host (image, script, API, embed) means adding it to that file, or the browser blocks it. Cloudflare Web Analytics injects its beacon at the edge, so its two hosts must stay in the CSP.

## 6. Rollback
- Fast: Coolify -> resource -> Deployments -> pick the last good deployment -> Redeploy / Rollback (reuses the previous image or commit).
- Permanent: `git revert <sha>` on `master` and push. CI passes, then deploy runs automatically.
- A bad DB change cannot be rolled back by redeploying; restore from backup (below).

## 7. Backups
Container names in Coolify are `<service>-<resource-uuid>-<suffix>`; find them with `docker ps --format '{{.Names}}' | grep -E '^(db|api)-'`.

```bash
DB=$(docker ps --format '{{.Names}}' | grep '^db-' | head -1)
# Dump (uses the container's own POSTGRES_* env)
docker exec "$DB" sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > portfolio-$(date +%F).dump
# Restore into an empty DB
docker exec -i "$DB" sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' < portfolio-YYYY-MM-DD.dump

# Uploads volume (volume name is prefixed with the resource uuid; check `docker volume ls | grep uploads`)
docker run --rm -v <uploads-volume>:/data -v "$PWD":/out alpine tar czf /out/uploads-$(date +%F).tgz -C /data .
```
Alternative: Coolify has scheduled backups for databases created as its own Database resource, but this DB lives inside the compose resource, so use cron plus the commands above. Copy dumps off the machine. `hf_cache` needs no backup.

## 8. Retiring Cloudflare Pages
- Delete the Pages project (Workers & Pages -> project -> Settings -> Delete), or disconnect its Git integration. Otherwise a "Cloudflare Pages" check keeps failing on every PR.
- Remove old secrets:
```bash
gh secret list
gh secret delete CLOUDFLARE_API_TOKEN      # and any other CLOUDFLARE_* entries listed
```
- Optionally delete the old `github-pages` environment (repo Settings -> Environments).

## 9. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| 502 / "Bad Gateway" from Traefik | Container unhealthy or still starting. Check Coolify logs and `docker ps` health. Confirm the domain port matches (web 80, api 8000). |
| 404 "page not found" from Traefik | Domain not set on that service in Coolify, or tunnel hostname does not match. |
| Tunnel error 1033 / 502 from Cloudflare | cloudflared cannot reach `coolify-proxy:80`; see 2.2. |
| api restarts in a loop | Production validation refuses a weak `JWT_SECRET` (under 32 chars or default) or empty `ADMIN_TOTP_SECRET`. Read `docker logs` for the api container. |
| Browser CORS errors | `CORS_ORIGINS` must list the exact origin (scheme + host, no trailing slash), including `www`. `VITE_API_URL` must be the api domain; rebuild after changing it. |
| Login works but session drops | Cookies: keep `COOKIE_SECURE=true` over HTTPS, `COOKIE_SAMESITE=lax`, empty `COOKIE_DOMAIN`. With `COOKIE_SECURE=false` on https, or `true` on plain http, the cookie is not stored. |
| First api boot very slow / health fails in deploy | Hugging Face model download into `hf_cache`. Wait; it is cached afterwards. Do not delete the volume. |
| Deploy workflow: "Missing: ..." | Set the secret/variables in section 4. |
| Deploy workflow: Coolify HTTP 302/403 | Cloudflare Access is blocking: wrong or expired `CF_ACCESS_CLIENT_ID` / `CF_ACCESS_CLIENT_SECRET`, or the Service Auth policy does not include the token (section 3.6). |
| Deploy workflow: Coolify HTTP 401 | `COOLIFY_TOKEN` wrong or lacks Deploy permission. HTTP 404: wrong `COOLIFY_RESOURCE_UUID`. |
| Something third-party is blocked in the browser (console: "Refused to ... Content Security Policy") | Add the host to the right directive in `nginx/security-headers.conf` and redeploy. |
| Deploy workflow: "no deployment_uuid" or poll status stays `unknown` | Warning only: `COOLIFY_TOKEN` lacks `read` permission (health-poll fallback is used), or the Coolify API shape changed. |
| Blog pages show stale/static content | Redeploy so prerender runs against the live API (section 5). |

## 10. Search Console
Google Search Console and IndexNow setup: see [`docs/seo.md`](seo.md).
