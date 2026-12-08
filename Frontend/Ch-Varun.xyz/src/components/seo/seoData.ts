// Single source of truth for per-route head data. Used at runtime by <Seo/> and at
// build time by scripts/prerender.mjs (bundled with esbuild), so both emit the same tags.
export const SITE = 'https://ch-varun.xyz';
export const OG_IMAGE = `${SITE}/og.png`;
export const PERSON_ID = `${SITE}/#person`;
const NAME = 'Varun Chaduvula';
const SEP = ' | ';

export interface PageMeta {
  path: string; // e.g. "/blog/foo"
  title: string; // no em dashes; pipe/colon only
  description: string;
  image?: string;
  imageAlt?: string;
  type?: 'website' | 'article' | 'profile';
  published?: string;
  tags?: string[];
  section?: string;
  jsonLd?: Record<string, unknown>[];
  summary?: string; // extra plain text for the <noscript> block
}

export interface BlogLike {
  slug: string;
  title: string;
  excerpt?: string | null;
  image?: string | null;
  tags?: string[];
  category?: string | null;
  datePublished?: string | null;
  dateModified?: string | null;
  content?: string;
}
export interface ExperienceLike {
  slug: string;
  title: string;
  role: string;
  year?: string;
  description?: string | null;
  image?: string | null;
  location?: string | null;
}

export const clip = (s: string, n = 158) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
};
const noDash = (s: string) => s.replace(/\s*[–—]\s*/g, ': ');
// Drops a trailing parenthetical such as " (Singapore, Remote)" to keep titles short.
const noParen = (s: string) => noDash(s).replace(/\s*\([^)]*\)\s*$/, '');

function breadcrumb(items: [string, string][]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + p })),
  };
}

export const homeMeta = (): PageMeta => ({
  path: '/',
  title: `${NAME} (Ch Varun)${SEP}AI Engineer`,
  description:
    'Ch Varun (Varun Chaduvula): AI engineer in Hyderabad at HashedIn by Deloitte. Built an OAuth2 + LLM gateway for 5,000+ developers and an MCP server.',
  type: 'profile',
  jsonLd: [{
    // Same @id as the Person in index.html: extra properties merge into that entity.
    '@type': 'Person',
    '@id': PERSON_ID,
    alternateName: ['Ch Varun', 'chvarun', 'Varun Ch', 'Chaduvula Varun'],
    homeLocation: {
      '@type': 'Place',
      address: { '@type': 'PostalAddress', addressLocality: 'Hyderabad', addressRegion: 'Telangana', addressCountry: 'IN' },
    },
    knowsAbout: ['LLM gateway', 'OAuth2', 'multi-agent systems', 'Generative AI', 'LangChain', 'pgvector'],
  }, {
    '@type': 'ProfilePage',
    '@id': `${SITE}/#profilepage`,
    url: SITE + '/',
    name: `${NAME} (Ch Varun)`,
    about: { '@id': PERSON_ID },
    mainEntity: { '@id': PERSON_ID },
  }],
  summary:
    'AI engineer at HashedIn by Deloitte. Work includes an OAuth2 + LLM gateway serving 5,000+ developers, a multi-agent content system, and the open-source OneForAll MCP server. Stack: Python, TypeScript, React, FastAPI, LangGraph, MCP, AWS and GCP.',
});

export const blogsMeta = (blogs: Pick<BlogLike, 'title'>[]): PageMeta => ({
  path: '/blogs',
  title: `Engineering Blog${SEP}Ch Varun`,
  description: clip(
    blogs.length
      ? `${blogs.length} engineering posts by Ch Varun on AI agents, RAG, MCP and LLM systems, including "${blogs[0].title}".`
      : 'Engineering posts by Ch Varun on AI agents, RAG, MCP and LLM systems.',
  ),
  jsonLd: [breadcrumb([['Home', '/'], ['Blogs', '/blogs']])],
  summary: blogs.map(b => b.title).join('; '),
});

export const testimonialsMeta = (): PageMeta => ({
  path: '/testimonials',
  title: `Testimonials${SEP}Ch Varun`,
  description: 'Quotes from colleagues and clients who have worked with Ch Varun (Varun Chaduvula), AI engineer.',
  jsonLd: [breadcrumb([['Home', '/'], ['Testimonials', '/testimonials']])],
});

export const privacyMeta = (): PageMeta => ({
  path: '/privacy',
  title: `Privacy Policy${SEP}Ch Varun`,
  description: 'What the ch-varun.xyz portfolio collects, why, and how to opt out of analytics.',
});

export const blogMeta = (b: BlogLike): PageMeta => {
  const url = `${SITE}/blog/${b.slug}`;
  const description = clip(b.excerpt || b.content || b.title);
  const image = b.image || OG_IMAGE;
  return {
    path: `/blog/${b.slug}`,
    title: `${noDash(b.title)}${SEP}Ch Varun`,
    description,
    image: b.image || undefined,
    imageAlt: b.title,
    type: 'article',
    published: b.datePublished || undefined,
    tags: b.tags,
    section: b.category || undefined,
    summary: description,
    jsonLd: [
      {
        '@type': 'BlogPosting',
        '@id': `${url}#post`,
        headline: b.title,
        description,
        image,
        ...(b.datePublished && { datePublished: b.datePublished, dateModified: b.dateModified || b.datePublished }),
        author: { '@id': PERSON_ID },
        publisher: { '@id': PERSON_ID },
        mainEntityOfPage: url,
        url,
        ...(b.tags?.length && { keywords: b.tags.join(', ') }),
        ...(b.category && { articleSection: b.category }),
        ...(b.content && { wordCount: b.content.split(/\s+/).filter(Boolean).length }),
        inLanguage: 'en',
      },
      breadcrumb([['Home', '/'], ['Blogs', '/blogs'], [b.title, `/blog/${b.slug}`]]),
    ],
  };
};

export const experienceMeta = (e: ExperienceLike): PageMeta => {
  const fallback = `${e.role} at ${e.title}${e.year ? ` (${e.year})` : ''}${e.location ? `, ${e.location}` : ''}.`;
  const description = clip(e.description?.trim() || `Ch Varun's work as ${fallback}`);
  return {
    path: `/experience/${e.slug}`,
    title: `${noParen(e.title)}: ${noParen(e.role)}${SEP}Ch Varun`,
    description,
    image: e.image || undefined,
    summary: description,
    jsonLd: [breadcrumb([['Home', '/'], ['Experience', '/experience'], [e.title, `/experience/${e.slug}`]])],
  };
};

export interface HeadTag { tag: 'meta' | 'link'; attrs: Record<string, string> }

// Everything except <title> and JSON-LD, as plain data (React renders it, prerender stringifies it).
export function headTags(m: PageMeta): HeadTag[] {
  const url = SITE + m.path;
  const image = m.image || OG_IMAGE;
  const alt = m.imageAlt || 'Ch Varun, AI engineer';
  const og = (property: string, content: string): HeadTag => ({ tag: 'meta', attrs: { property, content } });
  const nm = (name: string, content: string): HeadTag => ({ tag: 'meta', attrs: { name, content } });
  return [
    nm('description', m.description),
    { tag: 'link', attrs: { rel: 'canonical', href: url } },
    og('og:site_name', 'Ch Varun'),
    og('og:title', m.title),
    og('og:description', m.description),
    og('og:url', url),
    og('og:type', m.type || 'website'),
    og('og:locale', 'en_IN'),
    og('og:image', image),
    ...(m.image ? [] : [og('og:image:width', '1200'), og('og:image:height', '630')]),
    og('og:image:alt', alt),
    ...(m.published ? [og('article:published_time', m.published)] : []),
    ...(m.section ? [og('article:section', m.section)] : []),
    ...(m.tags || []).map(t => og('article:tag', t)),
    nm('twitter:card', 'summary_large_image'),
    nm('twitter:title', m.title),
    nm('twitter:description', m.description),
    nm('twitter:image', image),
    nm('twitter:image:alt', alt),
  ];
}

export const ldDoc = (nodes: Record<string, unknown>[]) =>
  JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c');
