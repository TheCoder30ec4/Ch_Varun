// Build-time head prerender. No browser: reads dist/index.html as a template and writes
// dist/<route>/index.html with route-specific <title>, meta, canonical, OG/Twitter, JSON-LD
// and a <noscript> text summary. The React root stays empty (createRoot mounts as before).
//
// Slugs come from the API (short timeout); if it is unreachable we fall back to src/data
// and warn. This script never fails the build because of the API.
import { build } from 'esbuild';
import { loadEnv } from 'vite';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const tmp = path.join(root, 'node_modules', '.cache', 'prerender');
const TIMEOUT_MS = 8000;

const env = { ...loadEnv('production', root, 'VITE_'), ...process.env };
const API = (env.VITE_API_URL || '').trim().replace(/\/+$/, '');

const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escText = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function getJson(p) {
  if (!API) throw new Error('VITE_API_URL not set');
  const res = await fetch(API + p, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`${p} -> HTTP ${res.status}`);
  return res.json();
}

// Bundle the TS sources (shared with the runtime <Seo/>) into plain ESM we can import.
async function loadSources() {
  await rm(tmp, { recursive: true, force: true });
  await build({
    entryPoints: {
      seoData: path.join(root, 'src/components/seo/seoData.ts'),
      blogs: path.join(root, 'src/data/blogs.ts'),
    },
    outdir: tmp, bundle: true, format: 'esm', platform: 'node', logLevel: 'silent',
  });
  const seo = await import(pathToFileURL(path.join(tmp, 'seoData.js')).href);
  const { blogs } = await import(pathToFileURL(path.join(tmp, 'blogs.js')).href);
  return { seo, staticBlogs: blogs };
}

function renderHead(seo, m) {
  const attrs = a => Object.entries(a).map(([k, v]) => `${k}="${esc(v)}"`).join(' ');
  const lines = [
    `<title>${escText(m.title)}</title>`,
    ...seo.headTags(m).map(({ tag, attrs: a }) => `<${tag} data-ssg ${attrs(a)} />`),
  ];
  if (m.jsonLd) lines.push(`<script data-ssg type="application/ld+json">${seo.ldDoc(m.jsonLd)}</script>`);
  return lines.join('\n    ');
}

function renderNoscript(m, links) {
  const li = links.map(l => `<li><a href="${esc(l.href)}">${escText(l.text)}</a></li>`).join('');
  return `<noscript>
      <h1>${escText(m.h1 || m.title)}</h1>
      <p>${escText(m.description)}</p>${m.summary && m.summary !== m.description ? `\n      <p>${escText(m.summary)}</p>` : ''}${li ? `\n      <ul>${li}</ul>` : ''}
    </noscript>`;
}

function page(template, seo, m, links = []) {
  const head = renderHead(seo, m);
  const out = template
    .replace(/<!--seo:start-->[\s\S]*?<!--seo:end-->/, `<!--seo:start-->\n    ${head}\n    <!--seo:end-->`)
    .replace('<div id="root"></div>', `<div id="root"></div>\n    ${renderNoscript(m, links)}`);
  if (out === template) throw new Error('template markers not found in dist/index.html');
  return out;
}

async function main() {
  const templatePath = path.join(dist, 'index.html');
  if (!existsSync(templatePath)) throw new Error('dist/index.html missing: run vite build first');
  const template = await readFile(templatePath, 'utf8');
  const { seo, staticBlogs } = await loadSources();

  // ---- data: API first, static fallback ----
  let blogs, experiences = [], testimonialCount = null, source = 'api';
  try {
    const rows = await getJson('/blogs');
    // Slugs become file paths under dist/: refuse anything that is not a plain slug.
    const SAFE_SLUG = /^[a-z0-9][a-z0-9-]*$/;
    const safe = (kind, x) => SAFE_SLUG.test(String(x.slug)) || (console.warn(`[prerender] skipping ${kind} with unsafe slug: ${JSON.stringify(x.slug)}`), false);
    blogs = rows.filter(b => b.published && safe('blog', b)).map(b => {
      const iso = b.date_published ?? b.created_at;
      return {
        slug: b.slug, title: b.title, excerpt: b.excerpt ?? '', image: b.image ?? '',
        tags: b.tags ?? [], category: b.category ?? '', content: b.content ?? '',
        datePublished: iso ? String(iso).slice(0, 10) : '',
        dateModified: b.updated_at ? String(b.updated_at).slice(0, 10) : '',
      };
    });
    experiences = (await getJson('/experiences')).filter(e => safe('experience', e));
    testimonialCount = (await getJson('/testimonials')).length;
  } catch (err) {
    source = 'static';
    console.warn(`[prerender] WARNING: API unavailable (${err.message}); using static fallback data`);
    blogs = staticBlogs;
    experiences = [];
    testimonialCount = null;
  }

  const jobs = []; // [route, meta, links]
  const home = seo.homeMeta();
  jobs.push(['/', { ...home, h1: 'Varun Chaduvula (Ch Varun), AI engineer' }, [
    { href: '/blogs', text: 'Engineering blog' },
  ]]);
  jobs.push(['/blogs', { ...seo.blogsMeta(blogs), h1: 'Engineering Blog' },
    blogs.map(b => ({ href: `/blog/${b.slug}`, text: b.title }))]);
  for (const b of blogs) jobs.push([`/blog/${b.slug}`, { ...seo.blogMeta(b), h1: b.title }, [{ href: '/blogs', text: 'All blog posts' }]]);
  for (const e of experiences) jobs.push([`/experience/${e.slug}`, { ...seo.experienceMeta(e), h1: `${e.title}: ${e.role}` }, []]);
  if (testimonialCount > 0) jobs.push(['/testimonials', { ...seo.testimonialsMeta(), h1: 'Testimonials' }, []]);
  else console.warn('[prerender] skipping /testimonials (no published testimonials, or API unavailable)');

  for (const [route, meta, links] of jobs) {
    const dir = route === '/' ? dist : path.join(dist, route);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'index.html'), page(template, seo, meta, links));
  }
  await rm(tmp, { recursive: true, force: true });
  console.log(`[prerender] ${jobs.length} routes written (${blogs.length} blogs, ${experiences.length} experiences, data: ${source})`);
}

main().catch(err => {
  // Template/bundle problems are real bugs; API problems were already handled above.
  console.error('[prerender] FAILED:', err);
  process.exit(1);
});
