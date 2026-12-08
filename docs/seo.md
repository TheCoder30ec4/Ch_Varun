# SEO

Every public route ships its own `<title>`, meta description, canonical, Open Graph/Twitter tags and
JSON-LD in the served HTML, with no JavaScript needed.

## What changed

- **Build-time prerender** (`Frontend/Ch-Varun.xyz/scripts/prerender.mjs`, chained into `npm run build`).
  No headless browser. After `vite build` it uses `dist/index.html` as a template and writes
  `dist/<route>/index.html` for `/`, `/blogs`, `/blog/:slug`, `/experience/:slug` and `/testimonials`.
  The head between `<!--seo:start-->` and `<!--seo:end-->` is replaced and a `<noscript>` block (h1, description,
  links) is added so non-JS crawlers see real text. `#root` stays empty; React mounts with `createRoot` (no hydration).
  - Slugs: `${VITE_API_URL}/blogs` (published only), `/experiences`, `/testimonials`, 8 s timeout. If the API is
    unreachable it warns and falls back to `src/data/*` (blogs only; no static experiences or testimonials exist).
    The build never fails because of the API.
  - `/testimonials` is only prerendered when the API reports at least one published testimonial.
  - The static host must serve `dist/<route>/index.html` for `/<route>` (nginx: `try_files $uri $uri/index.html /index.html`).
- **Shared head data**: `src/components/seo/seoData.ts` builds titles, descriptions and JSON-LD. Both the prerender
  and the runtime `<Seo/>` component (`src/components/seo/Seo.tsx`, React 19 native `<title>/<meta>/<link>` hoisting)
  use it, so client navigation updates the head identically. DOM-mutation head code in `BlogDetailPage` is gone.
  Titles use ` | ` and `:`, never em dashes. Prerendered tags carry `data-ssg`; `<Seo/>` removes them when it mounts.
- **JSON-LD**: site-wide `Person` (sameAs LinkedIn, GitHub, X as used on the site; absolute image) and `WebSite`
  (no SearchAction, the site has no search) live in `index.html`. Per page: `ProfilePage` (home), `BlogPosting` +
  `BreadcrumbList` (blog posts), `BreadcrumbList` (blogs, experience, testimonials). Only data present on the
  site is used: no ratings, reviews, addresses or service-area claims.
- **OG image**: `public/og.png`, 1200x630, ink `#0a0a0a`, Cormorant Garamond italic, gold `#d4af37`, IBM Plex Mono label.
  Blog posts use their own image when set.
- **robots.txt**: allows everything except `/admin`, points to `https://ch-varun.xyz/sitemap.xml`. The old
  `Disallow: /assets/` is removed (it blocked the JS/CSS Google needs to render pages) and so are the per-bot
  groups (a named group ignores the `*` group, so they would have re-allowed `/admin`).
- **Sitemaps**: static `public/sitemap.xml` and `public/sitemaps/*` removed; the API serves `/sitemap.xml` and
  `/sitemaps/{pages,blogs,experience}.xml` (see `contracts/sitemap.md`), proxied by nginx.
- `index.html`: font preloads for Cormorant Garamond 400 and IBM Plex Mono 400; Google Fonts preconnects removed.
  `react-snap` removed. `esbuild` is now an explicit dev dependency (it was already installed via Vite).

## Verify locally

```bash
cd Frontend/Ch-Varun.xyz
VITE_API_URL=https://api.ch-varun.xyz npm run build   # API down is fine: static fallback is used
grep '<title>' dist/blogs/index.html
```

## Google Search Console with a service account

Use the Domain property so every host and scheme is covered. Keep the key out of git.

1. Create a GCP project (console.cloud.google.com) and enable the **Google Search Console API** (APIs & Services > Library).
2. IAM & Admin > Service Accounts > create one (for example `gsc-reader`). No GCP roles are needed.
3. Open the account > Keys > Add key > JSON. Save it locally (for example `~/.config/gsc/ch-varun-key.json`, `chmod 600`).
   **Never commit it**; it is a credential. Do not put it in the repo, CI logs or Docker images.
4. In Search Console, add the Domain property `ch-varun.xyz` and verify it with the **DNS TXT** record it shows
   (add the TXT at the DNS provider, then click Verify).
5. Settings > Users and permissions > Add user: the service account email
   (`gsc-reader@<project>.iam.gserviceaccount.com`) with permission **Owner** (needed for sitemap submission via API;
   Restricted is enough for read-only reporting).
6. Use the key through `GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json` with the Search Console API
   (`sc-domain:ch-varun.xyz` is the site URL for the Domain property).

### Submit the sitemap

Search Console > Sitemaps > `sitemap.xml` (the index at `https://ch-varun.xyz/sitemap.xml`). Or via API:
`PUT https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Ach-varun.xyz/sitemaps/https%3A%2F%2Fch-varun.xyz%2Fsitemap.xml`.
Confirm it lists `pages.xml`, `blogs.xml`, `experience.xml` with no errors.

## IndexNow (Bing, Yandex and others; not Google)

1. Generate a key: 8 to 128 hex characters, for example `openssl rand -hex 16`.
2. Set `INDEXNOW_KEY` in the API environment. The API serves the key file at `https://ch-varun.xyz/{key}.txt`
   (nginx proxies `^/[a-f0-9]{8,128}\.txt$` to the API) and the admin sitemap-regenerate action pings IndexNow.
3. Check: `curl https://ch-varun.xyz/<key>.txt` returns the key.

## Search Console and GA4 (manual steps)

The `ch-varun.xyz` property is already verified by DNS TXT record.

1. Search Console > Sitemaps: submit `https://ch-varun.xyz/sitemap.xml`.
2. URL Inspection: for `/`, `/blogs` and each blog post, run "Test live URL", then "Request indexing".
3. Link GA4 and Search Console: GA Admin > Product links > Search Console links > Link, choose the property and the
   web stream. GA4 itself needs `VITE_GA_MEASUREMENT_ID` set at build time (see `DEPLOY.md`) and only records visitors
   who accept the cookie banner.

## Post-deploy checklist

- [ ] `curl -s https://ch-varun.xyz/blogs | grep -E '<title>|canonical'` shows route-specific values (no JS).
- [ ] `curl -s https://ch-varun.xyz/blog/<slug>` has the post title, canonical and BlogPosting JSON-LD.
- [ ] `https://ch-varun.xyz/robots.txt` lists the sitemap and `/admin` is disallowed; `/sitemap.xml` returns XML from the API.
- [ ] `https://ch-varun.xyz/og.png` returns 200, `image/png`. Check the card in the LinkedIn Post Inspector and X preview.
- [ ] Rich Results Test / Schema validator on `/` and one blog post: no errors.
- [ ] Search Console URL Inspection for `/`, `/blogs`, one `/blog/<slug>`: "Test live URL", then "Request indexing".
- [ ] Search Console > Sitemaps shows `sitemap.xml` as Success.
- [ ] PageSpeed Insights baseline (mobile and desktop) for `/` and a blog post; record LCP, INP, CLS in the PR or notes
  and compare after later changes.
- [ ] Re-run the prerender check after content changes: published blogs and experiences are baked in at build time, so
  **rebuild/redeploy the frontend when slugs are added or renamed** (the API sitemap updates immediately, the
  prerendered head does not).
