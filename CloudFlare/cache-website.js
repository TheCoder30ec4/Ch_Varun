    /**
     * Edge cache for ch-varun.xyz.
     *
     * Clients read the site snapshot from here instead of hitting the Render
     * backend directly, so a cold-started (or sleeping) backend never blocks a
     * visitor. Upstash holds the snapshot; this Worker is the HTTP front door,
     * since browsers can't speak Redis and the token must stay server-side.
     *
     * It also resolves visitor geo (request.cf) and returns it with the snapshot,
     * so the client can post it to the backend's analytics endpoint — the browser
     * can't determine its own IP or location, but the edge can.
     *
     * Routes
     *   GET  /snapshot  → cached site JSON + visitor info
     *   GET  /visitor   → visitor info only
     *   POST /refresh   → re-pull from origin and overwrite the cache
     *   GET  /health    → worker + cache status
     *
     * Config (Settings → Variables and Secrets)
     *   ORIGIN_URL                plain text — backend base URL
     *   UPSTASH_REDIS_REST_URL    secret
     *   UPSTASH_REDIS_REST_TOKEN  secret — must be the read/write token
     *   REFRESH_SECRET            secret — bearer token for POST /refresh
     */

    const DEFAULT_ORIGIN = 'https://ch-varun-1.onrender.com';
    const SNAPSHOT_PATH = '/cache/snapshot';
    const KEY = 'site:snapshot';

    // Render free tier cold-starts slowly; give it room before giving up.
    const ORIGIN_TIMEOUT_MS = 60_000;

    const CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    };

    // Trailing slash would double up against SNAPSHOT_PATH.
    const originOf = (env) => (env.ORIGIN_URL || DEFAULT_ORIGIN).replace(/\/$/, '');

    const json = (body, status = 200, extra = {}) =>
    new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS, ...extra },
    });

    /* ── Visitor info ───────────────────────────────────────────────────── */

    function visitorInfo(request) {
    const cf = request.cf || {};
    return {
        ip: request.headers.get('CF-Connecting-IP') || null,
        country: cf.country || null,
        city: cf.city || null,
        region: cf.region || null,
        timezone: cf.timezone || null,
        isp: cf.asOrganization || null,
    };
    }

    /* ── Upstash REST helpers ───────────────────────────────────────────── */

    async function upstash(env, command) {
    const res = await fetch(env.UPSTASH_REDIS_REST_URL, {
        method: 'POST',
        headers: {
        Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`,
        'Content-Type': 'application/json',
        },
        body: JSON.stringify(command),
    });
    if (!res.ok) throw new Error(`Upstash ${res.status}: ${await res.text()}`);
    return (await res.json()).result;
    }

    const cacheGet = (env) => upstash(env, ['GET', KEY]);
    // No TTL: a stale snapshot beats no snapshot if a refresh ever fails.
    const cacheSet = (env, value) => upstash(env, ['SET', KEY, value]);

    /* ── Origin ─────────────────────────────────────────────────────────── */

    async function fetchSnapshot(env) {
    const res = await fetch(originOf(env) + SNAPSHOT_PATH, {
        signal: AbortSignal.timeout(ORIGIN_TIMEOUT_MS),
        headers: { 'User-Agent': 'ch-varun-cache-worker' },
    });
    if (!res.ok) throw new Error(`Origin ${res.status}`);
    const text = await res.text();
    JSON.parse(text); // reject a truncated/HTML response before caching it
    return text;
    }

    async function refresh(env) {
    const snapshot = await fetchSnapshot(env);
    await cacheSet(env, snapshot);

    // Taglines describe this content, so regenerate them alongside it. Failure
    // here must not fail the refresh — the frontend has its own fallback copy.
    try {
        const taglines = await generateTaglines(env, JSON.parse(snapshot));
        await upstash(env, ['SET', TAGLINE_KEY, JSON.stringify(taglines)]);
    } catch (err) {
        console.error('tagline refresh failed:', err.message);
    }

    return snapshot;
    }

    /* ── Section taglines ───────────────────────────────────────────────── */

    // One-line invitations shown beside the chat button while a visitor reads a
    // section. Generated from the live snapshot so they can never describe content
    // that isn't there — an empty Works section must not claim "here are his
    // projects". Regenerated with the snapshot, so they track content changes.
    const TAGLINE_KEY = 'site:taglines';
    const TAGLINE_MODEL = 'openai/gpt-oss-120b';

    const FALLBACK_TAGLINES = {
    home: "Hey! I'm Varun's AI — ask me anything about his work.",
    about: 'Ask me anything about his background.',
    experience: 'Ask me what he actually did in any of these roles.',
    works: 'Ask me what he has been building lately.',
    blogs: 'Ask me what he has been writing about.',
    contact: 'I can pass a message straight to Varun.',
    };

    /** Compact fact sheet — the only thing the model sees. */
    function sectionFacts(snap) {
    const list = (xs, f) =>
        xs.length ? xs.slice(0, 4).map(f).join('; ') : 'EMPTY — nothing published';

    const works = snap.works ?? [];
    const blogs = snap.blogs ?? [];
    const exps = snap.experiences ?? [];

    return [
        `about: ${(snap.about?.content || '').replace(/\s+/g, ' ').slice(0, 400) || 'EMPTY'}`,
        `works (${works.length}): ${list(works, (w) => `${w.title}${w.tags?.length ? ` [${w.tags.join(', ')}]` : ''}`)}`,
        `experience (${exps.length}): ${list(exps, (e) => `${e.title} at ${e.role}`)}`,
        `blogs (${blogs.length}): ${list(blogs, (b) => b.title)}`,
    ].join('\n');
    }

    async function generateTaglines(env, snap) {
    if (!env.GROQ_API_KEY) return FALLBACK_TAGLINES;

    const prompt = [
        "Write one-line chat invitations for Ch Varun's portfolio site. Each appears in a small",
        'speech bubble beside an AI chat button while the visitor reads that section.',
        '',
        'Rules:',
        '- Max 12 words each. Conversational and inviting, spoken by the assistant.',
        '- Describe ONLY what the facts show. If a section is marked EMPTY, do NOT imply content',
        '  exists — invite a question about the topic instead (e.g. for empty works:',
        '  "Ask me what he is building at the moment").',
        '- No markdown, no surrounding quotes, no emoji.',
        '- Return strict JSON with exactly these keys: home, about, experience, works, blogs, contact.',
        '',
        'FACTS:',
        sectionFacts(snap),
    ].join('\n');

    try {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
            model: TAGLINE_MODEL,
            max_completion_tokens: 500,
            temperature: 0.7,
            reasoning_effort: 'low',
            response_format: { type: 'json_object' },
            messages: [{ role: 'user', content: prompt }],
        }),
        });
        if (!res.ok) throw new Error(`groq ${res.status}`);

        const parsed = JSON.parse((await res.json()).choices?.[0]?.message?.content ?? '{}');

        // Validate per key — a malformed reply must not put broken copy on the site.
        const out = {};
        for (const key of Object.keys(FALLBACK_TAGLINES)) {
        const v = parsed[key];
        out[key] =
            typeof v === 'string' && v.trim() && v.trim().length < 120
            ? v.trim()
            : FALLBACK_TAGLINES[key];
        }
        return out;
    } catch (err) {
        console.error('tagline generation failed:', err.message);
        return FALLBACK_TAGLINES;
    }
    }

    const taglinesGet = (env) => upstash(env, ['GET', TAGLINE_KEY]);

    /* ── Handlers ───────────────────────────────────────────────────────── */

    async function handleSnapshot(request, env) {
    const visitor = visitorInfo(request);

    let cached = null;
    try {
        cached = await cacheGet(env);
    } catch (err) {
        console.error('cache read failed:', err.message);
    }

    let snapshot = cached;
    let hit = true;

    if (!snapshot) {
        // Cold cache — pay the origin cost once, then store it.
        try {
        snapshot = await refresh(env);
        hit = false;
        } catch (err) {
        return json({ error: 'snapshot unavailable', detail: err.message }, 503);
        }
    }

    let taglines = null;
    try {
        taglines = await taglinesGet(env);
    } catch {
        /* taglines are a nicety — the frontend falls back to its own copy */
    }

    // Splice extras into the cached JSON without reserializing the whole
    // payload — string concat is cheaper than parse + stringify on every hit.
    const prefix = taglines
        ? `{"visitor":${JSON.stringify(visitor)},"taglines":${taglines},`
        : `{"visitor":${JSON.stringify(visitor)},`;
    const body = prefix + snapshot.slice(1);

    return new Response(body, {
        headers: {
        'Content-Type': 'application/json; charset=utf-8',
        // Per-visitor geo, so never store this in a shared cache.
        'Cache-Control': 'private, no-store',
        'X-Cache': hit ? 'HIT' : 'MISS',
        ...CORS,
        },
    });
    }

    export default {
    async fetch(request, env, ctx) {
        const { pathname } = new URL(request.url);

        if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS });
        }

        if (pathname === '/snapshot' || pathname === '/') {
        return handleSnapshot(request, env);
        }

        if (pathname === '/visitor') {
        return json(visitorInfo(request), 200, { 'Cache-Control': 'private, no-store' });
        }

        if (pathname === '/refresh' && request.method === 'POST') {
        // Shared secret so only you (or the cron) can force a re-pull.
        const token = request.headers.get('Authorization')?.replace('Bearer ', '');
        if (!env.REFRESH_SECRET || token !== env.REFRESH_SECRET) {
            return json({ error: 'unauthorized' }, 401);
        }
        try {
            const snapshot = await refresh(env);
            return json({ ok: true, bytes: snapshot.length });
        } catch (err) {
            return json({ ok: false, error: err.message }, 502);
        }
        }

        if (pathname === '/health') {
        let cached = false;
        try {
            cached = Boolean(await cacheGet(env));
        } catch {}
        return json({ ok: true, cached, origin: originOf(env) });
        }

        return json({ error: 'not found' }, 404);
    },

    async scheduled(event, env, ctx) {
        ctx.waitUntil(
        refresh(env)
            .then((s) => console.info('snapshot refreshed:', s.length, 'bytes'))
            .catch((err) => console.error('refresh failed:', err.message)),
        );
    },
    };
