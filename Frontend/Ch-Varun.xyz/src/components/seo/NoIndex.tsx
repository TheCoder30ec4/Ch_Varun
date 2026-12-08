import { useLayoutEffect } from 'react';

// Head for non-indexable pages (404, admin). React 19 hoists <title>/<meta>; the
// effect drops the static index.html title and data-ssg homepage tags (canonical etc.).
export default function NoIndex({ title = 'Ch Varun' }: { title?: string }) {
  useLayoutEffect(() => {
    document.head.querySelectorAll('[data-ssg]').forEach(n => n.remove());
    document.head.querySelectorAll('title').forEach(n => { if (n.textContent !== title) n.remove(); });
  }, [title]);
  return (
    <>
      <title>{title}</title>
      <meta name="robots" content="noindex" />
    </>
  );
}
