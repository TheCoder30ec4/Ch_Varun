import { useLayoutEffect } from 'react';
import { headTags, ldDoc, type PageMeta } from './seoData';

// React 19 hoists <title>/<meta>/<link> into <head>. The build-time prerender (and
// index.html) mark their copies with data-ssg (except <title>, see below); drop them once React owns the head.
// The static <title> has no marker (crawlers and greps expect a plain <title>), so grab it
// at module load, before React hoists its own.
const staticTitle = typeof document === 'undefined' ? null : document.head.querySelector('title');

// Same value as the static tag in index.html, which is dropped above.
const ROBOTS = 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';

export default function Seo({ meta }: { meta: PageMeta }) {
  useLayoutEffect(() => {
    document.head.querySelectorAll('[data-ssg]').forEach(n => n.remove());
    staticTitle?.remove();
  }, []);
  return (
    <>
      <title>{meta.title || 'Ch Varun'}</title>
      <meta name="robots" content={ROBOTS} />
      {headTags(meta).map(({ tag, attrs }) => {
        const key = `${attrs.name ?? attrs.property ?? attrs.rel}:${attrs.content ?? attrs.href}`;
        return tag === 'meta' ? <meta key={key} {...attrs} /> : <link key={key} {...attrs} />;
      })}
      {meta.jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldDoc(meta.jsonLd) }} />}
    </>
  );
}
