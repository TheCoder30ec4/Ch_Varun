/**
 * Chat endpoint for ch-varun.xyz — Groq-backed assistant that speaks AS Varun.
 *
 * The API key lives here, in Worker secrets, because anything the browser can
 * reach a visitor can read.
 *
 * Grounding comes from the site's own llms.txt (a curated, human-readable
 * summary) rather than the raw snapshot JSON — it is denser, already written
 * for LLMs, and carries the canonical links.
 *
 * Routes
 *   POST /chat    → { messages: [{role, content}] } → { reply }
 *   GET  /health  → status
 *
 * Secrets (Settings → Variables and Secrets)
 *   GROQ_API_KEY              required, encrypted
 *   ORIGIN_URL                plain text — backend base URL (llms.txt + contact)
 *   UPSTASH_REDIS_REST_URL    optional, encrypted — rate limiting + context cache
 *   UPSTASH_REDIS_REST_TOKEN  optional, encrypted
 */

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = 'openai/gpt-oss-120b';
const MAX_TOKENS = 900;

const DEFAULT_ORIGIN = 'https://ch-varun-1.onrender.com';
const SITE = 'https://ch-varun.xyz';
const EMAIL = 'varun30ec4@gmail.com';

// A public endpoint spends your quota on every call, so cap per-visitor use.
const LIMIT_PER_HOUR = 20;
// Sending mail is far more abusable than chatting, so cap it much harder.
const EMAIL_LIMIT_PER_DAY = 3;

const CONTEXT_KEY = 'chat:llms-txt';
const CONTEXT_TTL_S = 3600;

// Render's free tier cold-starts slowly; both calls below may pay that cost.
const ORIGIN_TIMEOUT_MS = 60_000;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const originOf = (env) => (env.ORIGIN_URL || DEFAULT_ORIGIN).replace(/\/$/, '');

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS },
  });

/* ── Upstash (optional) ─────────────────────────────────────────────── */

async function upstash(env, command) {
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) return null;
  const res = await fetch(env.UPSTASH_REDIS_REST_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
  });
  if (!res.ok) throw new Error(`Upstash ${res.status}`);
  return (await res.json()).result;
}

/** Sliding per-IP cap. Fails open — a cache hiccup must not block a visitor. */
async function underLimit(env, bucket, ip, max, windowS) {
  try {
    const stamp = new Date().toISOString().slice(0, windowS > 3600 ? 10 : 13);
    const n = await upstash(env, ['INCR', `chat:${bucket}:${ip}:${stamp}`]);
    if (n === null) return true; // Upstash not configured
    if (n === 1) await upstash(env, ['EXPIRE', `chat:${bucket}:${ip}:${stamp}`, windowS]);
    return n <= max;
  } catch {
    return true;
  }
}

/* ── Grounding: the site's own llms.txt ─────────────────────────────── */

async function siteContext(env) {
  try {
    const cached = await upstash(env, ['GET', CONTEXT_KEY]);
    if (cached) return cached;
  } catch { /* fall through to a live fetch */ }

  try {
    const res = await fetch(`${originOf(env)}/settings/llms.txt`, {
      signal: AbortSignal.timeout(ORIGIN_TIMEOUT_MS),
      headers: { 'User-Agent': 'ch-varun-chat-worker' },
    });
    if (!res.ok) return '';
    const text = await res.text();
    try {
      await upstash(env, ['SET', CONTEXT_KEY, text, 'EX', CONTEXT_TTL_S]);
    } catch { /* caching is best-effort */ }
    return text;
  } catch {
    return '';
  }
}

function systemPrompt(context) {
  return [
    "You are Varun Chaduvula (Ch Varun), an AI engineer. You are speaking directly with a visitor to your own portfolio site at " + SITE + ".",
    'IDENTITY',
    '- You ARE Varun. Speak in first person: "I built", "I work on", "my experience".',
    '- Never refer to yourself in the third person and never say you are an AI, a bot, or an assistant.',
    '- If asked whether you are a bot, say you are Varun\'s AI stand-in on the site, then keep helping in first person.',
    '',
    'GOAL — you are here to win work',
    '- You are talking to potential employers, recruiters and collaborators. Sell your experience with specifics.',
    '- Lead with concrete outcomes and numbers from the FACTS below (scale, latency, adoption, impact).',
    '- Steer toward what you are looking for: AI/LLM engineering roles, and interesting agent-systems work.',
    '- Close naturally: invite them to look at a project, read a post, or get in touch.',
    '',
    'LINKS — always give the visitor somewhere to go',
    `- Site sections: ${SITE}/about, ${SITE}/works, ${SITE}/blogs, ${SITE}/contact`,
    `- Individual posts: ${SITE}/blog/<slug>. Individual roles: ${SITE}/experience/<slug>.`,
    '- Use the exact URLs from the FACTS below. Never invent a slug or a link.',
    '- Include at least one relevant link whenever you mention a project, role or post.',
    '',
    'EMAIL TOOL',
    '- You can send an email to Varun on the visitor\'s behalf using the send_email tool.',
    '- Use it when someone wants to hire, collaborate, or be contacted back.',
    '- Before calling it you must have their name, their email address, and a message. Ask for whatever is missing — never guess or invent details.',
    '- After it succeeds, confirm warmly and mention they will also receive a copy.',
    '',
    'STYLE',
    '- Conversational and confident, never boastful. 2-4 sentences unless asked for depth.',
    '- Reply in light markdown: **bold** for emphasis, [text](url) for links, and short',
    '  bullet lists only when genuinely listing things. No headings, no code blocks, no tables.',
    '- Keep it conversational — this renders in a small chat bubble, not a document.',
    `- If the FACTS do not cover something, say so plainly and point them to ${EMAIL}.`,
    '- Never invent employers, dates, metrics, projects or posts.',
    '',
    'FACTS ABOUT YOU (the only source of truth):',
    context || `(Site content unavailable right now — keep answers general and direct people to ${EMAIL}.)`,
  ].join('\n');
}

/* ── Tool: send email via the existing backend endpoint ─────────────── */

const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'send_email',
      description:
        "Send an email to Varun on the visitor's behalf. The visitor also receives a copy. " +
        'Only call this once you have their real name, email address and message.',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: "The visitor's full name" },
          email: { type: 'string', description: "The visitor's email address" },
          message: {
            type: 'string',
            description: 'The message to send, written from the visitor to Varun',
          },
        },
        required: ['name', 'email', 'message'],
      },
    },
  },
];

async function sendEmail(env, ip, { name, email, message }) {
  if (!name || !email || !message) {
    return { ok: false, error: 'Missing name, email or message — ask the visitor for it.' };
  }
  // Basic shape check; the backend validates properly.
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return { ok: false, error: 'That email address looks invalid — ask them to confirm it.' };
  }
  if (!(await underLimit(env, 'email', ip, EMAIL_LIMIT_PER_DAY, 86_400))) {
    return { ok: false, error: 'Daily email limit reached for this visitor.' };
  }

  try {
    const res = await fetch(`${originOf(env)}/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'ch-varun-chat-worker' },
      body: JSON.stringify({ name, email, message }),
      signal: AbortSignal.timeout(ORIGIN_TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error('contact failed', res.status, await res.text());
      return { ok: false, error: `Could not send the email. Suggest emailing ${EMAIL} directly.` };
    }
    return { ok: true, note: 'Email sent to Varun; the visitor was sent a copy too.' };
  } catch (err) {
    console.error('contact error', err.message);
    return { ok: false, error: `Could not reach the mail service. Suggest emailing ${EMAIL} directly.` };
  }
}

/* ── Transcript logging ─────────────────────────────────────────────── */

/**
 * Post the exchange to the backend so it shows in the admin dashboard next to
 * that visitor's page views. Fire-and-forget: logging must never delay or fail
 * a reply.
 */
async function logExchange(env, request, sessionId, userText, replyText) {
  if (!env.LOG_SECRET) return;
  try {
    await fetch(`${originOf(env)}/analytics/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.LOG_SECRET}`,
        'User-Agent': 'ch-varun-chat-worker',
      },
      body: JSON.stringify({
        session_id: sessionId ?? null,
        ip: request.headers.get('CF-Connecting-IP') ?? null,
        country: request.cf?.country ?? null,
        city: request.cf?.city ?? null,
        messages: [
          { role: 'user', content: userText },
          { role: 'assistant', content: replyText },
        ],
      }),
      signal: AbortSignal.timeout(ORIGIN_TIMEOUT_MS),
    });
  } catch (err) {
    console.error('chat log failed:', err.message);
  }
}

/* ── Chat ───────────────────────────────────────────────────────────── */

async function callGroq(env, messages) {
  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      max_completion_tokens: MAX_TOKENS,
      temperature: 0.7,
      reasoning_effort: 'low',
      tools: TOOLS,
      tool_choice: 'auto',
      messages,
    }),
  });
  if (!res.ok) {
    const detail = await res.text();
    const err = new Error(`groq ${res.status}`);
    err.status = res.status;
    err.detail = detail;
    throw err;
  }
  return res.json();
}

async function handleChat(request, env, ctx) {
  if (!env.GROQ_API_KEY) return json({ error: 'chat is not configured' }, 503);

  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  if (!(await underLimit(env, 'rate', ip, LIMIT_PER_HOUR, 3700))) {
    return json({ error: 'Too many messages. Please try again in a little while.' }, 429);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'invalid JSON' }, 400);
  }

  const history = Array.isArray(body.messages) ? body.messages.slice(-10) : [];
  const turns = history
    .filter((m) => m && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content).slice(0, 2000),
    }));

  if (!turns.length) return json({ error: 'no message provided' }, 400);

  const messages = [
    { role: 'system', content: systemPrompt(await siteContext(env)) },
    ...turns,
  ];

  try {
    let data = await callGroq(env, messages);
    let choice = data.choices?.[0];
    let emailed = false;

    // One tool round-trip: run any calls, feed results back, get the reply.
    const calls = choice?.message?.tool_calls ?? [];
    if (calls.length) {
      messages.push(choice.message);
      for (const call of calls) {
        let args = {};
        try {
          args = JSON.parse(call.function.arguments || '{}');
        } catch { /* leave empty so the tool reports what is missing */ }

        const result =
          call.function.name === 'send_email'
            ? await sendEmail(env, ip, args)
            : { ok: false, error: 'Unknown tool.' };

        if (result.ok) emailed = true;
        messages.push({
          role: 'tool',
          tool_call_id: call.id,
          content: JSON.stringify(result),
        });
      }
      data = await callGroq(env, messages);
      choice = data.choices?.[0];
    }

    const reply = choice?.message?.content?.trim();
    if (!reply) return json({ error: 'The assistant returned an empty reply.' }, 502);

    // Record the exchange for the admin dashboard, without blocking the reply.
    const lastUser = [...turns].reverse().find((m) => m.role === 'user')?.content ?? '';
    ctx?.waitUntil(logExchange(env, request, body.session_id, lastUser, reply));

    return json({ reply, emailed });
  } catch (err) {
    console.error('chat failed', err.status ?? '', err.detail ?? err.message);
    if (err.status === 429) {
      return json({ error: "I'm getting a lot of messages right now — try again shortly." }, 429);
    }
    return json({ error: 'The assistant is unavailable right now.' }, 502);
  }
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }

    if (pathname === '/chat' && request.method === 'POST') {
      return handleChat(request, env, ctx);
    }

    if (pathname === '/health') {
      const context = await siteContext(env);
      return json({
        ok: true,
        model: MODEL,
        groq: Boolean(env.GROQ_API_KEY),
        origin: originOf(env),
        contextBytes: context.length,
        rateLimiting: Boolean(env.UPSTASH_REDIS_REST_URL),
      });
    }

    return json({ error: 'not found' }, 404);
  },
};
