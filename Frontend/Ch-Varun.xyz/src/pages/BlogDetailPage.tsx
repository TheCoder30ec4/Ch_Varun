import { useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useBlog, useBlogs } from '../lib/content';
import MarkdownContent from '../components/ui/MarkdownContent';

function setMeta(property: string, content: string) {
  if (!content.trim()) return; // never overwrite a tag with an empty value
  let el = document.querySelector<HTMLMetaElement>(`meta[property="${property}"],meta[name="${property}"]`);
  if (!el) {
    el = document.createElement('meta');
    if (property.startsWith('og:') || property.startsWith('article:')) {
      el.setAttribute('property', property);
    } else {
      el.setAttribute('name', property);
    }
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export default function BlogDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { blog, loading } = useBlog(slug);
  const { blogs } = useBlogs();
  const schemaRef = useRef<HTMLScriptElement | null>(null);

  useEffect(() => {
    if (!blog) return;

    // Page title
    document.title = `${blog.title} | Ch Varun — AI Engineer Blog`;

    // Open Graph — per-article overrides (Discover reads these)
    setMeta('og:title', `${blog.title} | Ch Varun`);
    setMeta('og:description', blog.excerpt);
    setMeta('og:image', blog.image);
    setMeta('og:image:width', '1280');
    setMeta('og:image:height', '720');
    setMeta('og:image:alt', blog.title);
    setMeta('og:url', `https://ch-varun.xyz/blog/${blog.slug}`);
    setMeta('og:type', 'article');
    setMeta('article:published_time', blog.datePublished);
    setMeta('article:author', 'https://ch-varun.xyz/#person');
    setMeta('article:section', blog.category);
    blog.tags.forEach(tag => {
      // append tag metas (don't dedupe — multiple article:tag is valid)
      const el = document.createElement('meta');
      el.setAttribute('property', 'article:tag');
      el.setAttribute('content', tag);
      el.setAttribute('data-blog-tag', 'true');
      document.head.appendChild(el);
    });

    // Twitter card
    setMeta('twitter:title', `${blog.title} | Ch Varun`);
    setMeta('twitter:description', blog.excerpt);
    setMeta('twitter:image', blog.image);
    setMeta('twitter:image:alt', blog.title);

    // Canonical link
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', `https://ch-varun.xyz/blog/${blog.slug}`);

    // BlogPosting JSON-LD for Google Discover / rich results
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      '@id': `https://ch-varun.xyz/blog/${blog.slug}`,
      headline: blog.title,
      description: blog.excerpt,
      image: {
        '@type': 'ImageObject',
        url: blog.image,
        width: 1280,
        height: 720,
      },
      datePublished: blog.datePublished,
      dateModified: blog.datePublished,
      author: {
        '@type': 'Person',
        '@id': 'https://ch-varun.xyz/#person',
        name: 'Varun Chaduvula',
        url: 'https://ch-varun.xyz',
      },
      publisher: {
        '@type': 'Person',
        '@id': 'https://ch-varun.xyz/#person',
        name: 'Varun Chaduvula',
        url: 'https://ch-varun.xyz',
      },
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': `https://ch-varun.xyz/blog/${blog.slug}`,
      },
      keywords: blog.tags.join(', '),
      articleSection: blog.category,
      wordCount: blog.content.split(/\s+/).length,
      url: `https://ch-varun.xyz/blog/${blog.slug}`,
      isPartOf: {
        '@type': 'Blog',
        '@id': 'https://ch-varun.xyz/blogs',
        name: 'Ch Varun — Engineering Blog',
        url: 'https://ch-varun.xyz/blogs',
      },
    };

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.text = JSON.stringify(schema);
    script.setAttribute('data-blog-schema', 'true');
    document.head.appendChild(script);
    schemaRef.current = script;

    return () => {
      // Per-run cleanup: only what this run injected. Defaults are restored on unmount below.
      document.querySelectorAll('meta[data-blog-tag]').forEach(el => el.remove());
      if (schemaRef.current) { schemaRef.current.remove(); schemaRef.current = null; }
    };
  }, [blog]);

  // Restore the homepage head once, when leaving the article.
  useEffect(() => () => {
    document.title = 'Varun Chaduvula (Ch Varun) | AI Engineer & Software Developer — Hyderabad';
    setMeta('og:title', 'Varun Chaduvula (Ch Varun) — AI Engineer & Software Developer');
    setMeta('og:description', 'AI Engineer building LLM-powered apps, ML pipelines, and cloud systems. Based in Hyderabad, India.');
    setMeta('og:image', 'https://ch-varun.xyz/preview.png');
    setMeta('og:type', 'profile');
    setMeta('og:url', 'https://ch-varun.xyz');
    setMeta('twitter:title', 'Varun Chaduvula (Ch Varun) — AI Engineer & Software Developer');
    setMeta('twitter:description', 'AI Engineer building LLM-powered apps, ML pipelines, and cloud systems.');
    setMeta('twitter:image', 'https://ch-varun.xyz/preview.png');
    document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.setAttribute('href', 'https://ch-varun.xyz/');
  }, []);

  useEffect(() => {
    const id = 'linkedin-badge-script';
    if (!document.getElementById(id)) {
      const script = document.createElement('script');
      script.id = id;
      script.src = 'https://platform.linkedin.com/badges/js/profile.js';
      script.async = true;
      script.defer = true;
      document.body.appendChild(script);
    }
  }, []);

  if (loading) {
    return <div style={{ minHeight: '100vh', background: 'var(--color-bg, #0a0a0a)' }} />;
  }

  if (!blog) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--color-bg, #0a0a0a)' }}>
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontFamily: 'var(--font-mono)', color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Blog not found</p>
          <button className="go-back" onClick={() => navigate(-1)} style={{ marginTop: '1rem', background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>← Go back</button>
        </div>
      </div>
    );
  }

  const related = blogs.filter(b => b.slug !== slug && b.category === blog.category).slice(0, 2);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg, #0a0a0a)', color: 'var(--color-text, #fff)' }}>
      <style>{`
        .bd-back {
          position: fixed; top: 1.5rem; left: 1.5rem; z-index: 100;
          display: flex; align-items: center; gap: 0.5rem;
          background: rgba(0,0,0,0.55); border: 1px solid rgba(255,255,255,0.1);
          backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
          padding: 0.5rem 1rem; border-radius: 100px; cursor: pointer;
          font-family: var(--font-mono); font-size: 0.72rem;
          letter-spacing: 0.08em; text-transform: uppercase;
          color: rgba(255,255,255,0.6); transition: color 0.2s, border-color 0.2s, background 0.2s;
          text-decoration: none;
        }
        .bd-back:hover { color: #fff; border-color: rgba(255,255,255,0.25); background: rgba(0,0,0,0.75); }

        .bd-hero {
          width: 100%; height: 420px;
          position: relative; overflow: hidden;
          display: flex; align-items: flex-end;
          padding: 0 0 3rem;
        }
        .bd-hero-img {
          position: absolute; inset: 0;
          width: 100%; height: 100%;
          object-fit: cover;
          filter: brightness(0.38) saturate(0.7);
        }
        .bd-hero-gradient {
          position: absolute; inset: 0;
          background: linear-gradient(to top, rgba(10,10,10,0.95) 0%, rgba(10,10,10,0.3) 60%, transparent 100%);
        }
        .bd-hero-inner { max-width: 780px; margin: 0 auto; width: 100%; padding: 0 2rem; position: relative; z-index: 1; }

        .bd-tag-row { display: flex; gap: 0.5rem; align-items: center; margin-bottom: 1rem; flex-wrap: wrap; }
        .bd-tag {
          font-family: var(--font-mono); font-size: 0.68rem;
          letter-spacing: 0.1em; text-transform: uppercase;
          background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.12);
          padding: 0.25rem 0.6rem; border-radius: 100px; color: rgba(255,255,255,0.6);
        }
        .bd-meta-dot { color: rgba(255,255,255,0.6); font-size: 0.6rem; }
        .bd-meta-text { font-family: var(--font-mono); font-size: 0.68rem; letter-spacing: 0.08em; color: rgba(255,255,255,0.6); }

        .bd-title {
          font-family: var(--font-display);
          font-size: clamp(1.8rem, 4.5vw, 3rem);
          font-weight: 400; line-height: 1.08; letter-spacing: -0.025em;
          color: #fff;
        }

        .bd-body { max-width: 780px; margin: 0 auto; padding: 3rem 2rem 6rem; }
        .bd-excerpt {
          font-size: 1.15rem; line-height: 1.7; color: rgba(255,255,255,0.5);
          margin-bottom: 2.5rem; font-style: italic;
          border-left: 2px solid rgba(212,175,55,0.4); padding-left: 1.25rem;
        }
        .bd-divider { width: 100%; height: 1px; background: rgba(255,255,255,0.06); margin-bottom: 2.5rem; }

        .bd-paragraph {
          font-size: 1rem; line-height: 1.85;
          color: rgba(255,255,255,0.55);
          margin-bottom: 1.75rem;
        }
        .bd-paragraph:first-of-type {
          font-size: 1.05rem; color: rgba(255,255,255,0.65);
        }

        /* Rendered markdown */
        .md-content { color: rgba(255,255,255,0.62); font-size: 1rem; line-height: 1.85; }
        .md-content > *:first-child { margin-top: 0; }
        .md-content p { margin: 0 0 1.6rem; }
        .md-content h1, .md-content h2, .md-content h3, .md-content h4 {
          color: #fff; font-weight: 700; line-height: 1.3; margin: 2.4rem 0 1rem; letter-spacing: -0.01em;
        }
        .md-content h1 { font-size: 1.7rem; }
        .md-content h2 { font-size: 1.4rem; }
        .md-content h3 { font-size: 1.18rem; }
        .md-content h4 { font-size: 1.02rem; }
        .md-content a { color: var(--color-accent); text-decoration: none; border-bottom: 1px solid rgba(212,175,55,0.35); }
        .md-content a:hover { border-bottom-color: var(--color-accent); }
        .md-content ul, .md-content ol { margin: 0 0 1.6rem; padding-left: 1.4rem; }
        .md-content li { margin: 0.4rem 0; }
        .md-content blockquote {
          margin: 1.6rem 0; padding: 0.4rem 1.25rem; color: rgba(255,255,255,0.5);
          border-left: 3px solid rgba(212,175,55,0.4); font-style: italic;
        }
        .md-content code {
          font-family: var(--font-mono, monospace); font-size: 0.88em;
          background: rgba(255,255,255,0.07); padding: 0.15em 0.4em; border-radius: 5px; color: #e7c66b;
        }
        .md-content pre {
          background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08);
          border-radius: 12px; padding: 1.1rem 1.25rem; overflow-x: auto; margin: 0 0 1.6rem;
        }
        .md-content pre code { background: none; padding: 0; color: rgba(255,255,255,0.8); font-size: 0.85rem; }
        .md-content img { max-width: 100%; height: auto; border-radius: 12px; margin: 1.5rem 0; }
        .md-content table { width: 100%; border-collapse: collapse; margin: 0 0 1.6rem; font-size: 0.92rem; }
        .md-content th, .md-content td { border: 1px solid rgba(255,255,255,0.1); padding: 0.6rem 0.8rem; text-align: left; }
        .md-content th { background: rgba(255,255,255,0.04); color: #fff; }
        .md-content hr { border: none; border-top: 1px solid rgba(255,255,255,0.1); margin: 2.2rem 0; }

        .bd-author-bar {
          display: flex; align-items: center; justify-content: space-between;
          flex-wrap: wrap; gap: 1.5rem;
          padding: 2rem 0; margin: 2.5rem 0 0;
          border-top: 1px solid rgba(255,255,255,0.06);
        }
        .bd-socials { display: flex; align-items: center; gap: 0.75rem; }
        .bd-social-link {
          display: flex; align-items: center; justify-content: center;
          width: 36px; height: 36px; border-radius: 10px;
          background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
          color: rgba(255,255,255,0.5); transition: color 0.2s, border-color 0.2s, background 0.2s;
          text-decoration: none;
        }
        .bd-social-link:hover { color: #fff; border-color: rgba(255,255,255,0.25); background: rgba(255,255,255,0.09); }
        .bd-linkedin-badge .LI-profile-badge { transform-origin: left center; }

        .bd-related-label {
          font-family: var(--font-mono); font-size: 0.68rem;
          letter-spacing: 0.14em; text-transform: uppercase;
          color: rgba(255,255,255,0.6); margin-bottom: 1.25rem;
          margin-top: 3rem; padding-top: 2.5rem;
          border-top: 1px solid rgba(255,255,255,0.06);
        }
        .bd-related-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1px; background: rgba(255,255,255,0.06); }
        .bd-related-card {
          background: var(--color-bg, #0a0a0a);
          padding: 1.5rem;
          text-decoration: none; color: inherit;
          transition: background 0.2s;
          display: block;
        }
        .bd-related-card:hover { background: rgba(255,255,255,0.03); }
        .bd-related-thumb {
          width: 100%; aspect-ratio: 16/9; object-fit: cover;
          border-radius: 4px; margin-bottom: 0.75rem;
          opacity: 0.7; transition: opacity 0.2s;
        }
        .bd-related-card:hover .bd-related-thumb { opacity: 0.9; }
        .bd-related-meta { font-family: var(--font-mono); font-size: 0.65rem; letter-spacing: 0.1em; text-transform: uppercase; color: rgba(255,255,255,0.6); margin-bottom: 0.5rem; }
        .bd-related-title { font-family: var(--font-display); font-size: 1rem; color: rgba(255,255,255,0.8); font-weight: 400; line-height: 1.3; }

        @media (max-width: 640px) {
          .bd-hero { height: 280px; padding-bottom: 2rem; }
          .bd-body { padding: 2rem 1.25rem 4rem; }
          .bd-related-grid { grid-template-columns: 1fr; }
          .bd-back { top: 1rem; left: 1rem; }
        }
      `}</style>

      <Link to="/blogs" className="bd-back">← All blogs</Link>

      {/* Hero with real 16:9 image — required for Google Discover */}
      <div className="bd-hero">
        <img src={blog.image} alt={blog.title} className="bd-hero-img" loading="eager" fetchPriority="high" />
        <div className="bd-hero-gradient" />
        <div className="bd-hero-inner">
          <div className="bd-tag-row">
            {blog.tags.map(t => <span key={t} className="bd-tag">{t}</span>)}
            <span className="bd-meta-dot">·</span>
            <span className="bd-meta-text">{blog.reading} read</span>
            <span className="bd-meta-dot">·</span>
            <span className="bd-meta-text">{blog.date}</span>
          </div>
          <h1 className="bd-title">{blog.title}</h1>
        </div>
      </div>

      <div className="bd-body">
        <p className="bd-excerpt">{blog.excerpt}</p>
        <div className="bd-divider" />
        <MarkdownContent content={blog.content} />

        {/* Author bar with LinkedIn badge + socials */}
        <div className="bd-author-bar">
          <div className="bd-linkedin-badge">
            <div
              className="badge-base LI-profile-badge"
              data-locale="en_US"
              data-size="medium"
              data-theme="dark"
              data-type="HORIZONTAL"
              data-vanity="ch-varun"
              data-version="v1"
            >
              <a className="badge-base__link LI-simple-link" href="https://www.linkedin.com/in/ch-varun/" target="_blank" rel="noreferrer">Varun Ch</a>
            </div>
          </div>
          <div className="bd-socials">
            <a href="https://github.com/TheCoder30ec4" className="bd-social-link" title="GitHub" target="_blank" rel="noreferrer">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5C5.6.5.5 5.6.5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.4-1.3-1.7-1.3-1.7-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.8-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.3 1.2.9-.3 2-.4 3-.4s2.1.1 3 .4c2.3-1.5 3.3-1.2 3.3-1.2.7 1.6.2 2.8.1 3.1.8.8 1.2 1.9 1.2 3.1 0 4.5-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6 4.6-1.5 7.9-5.8 7.9-10.9C23.5 5.6 18.4.5 12 .5z"/></svg>
            </a>
            <a href="https://www.linkedin.com/in/ch-varun/" className="bd-social-link" title="LinkedIn" target="_blank" rel="noreferrer">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M20.5 2h-17C2.7 2 2 2.7 2 3.5v17c0 .8.7 1.5 1.5 1.5h17c.8 0 1.5-.7 1.5-1.5v-17c0-.8-.7-1.5-1.5-1.5zM8 19H5V9h3v10zM6.5 7.7C5.5 7.7 4.7 6.9 4.7 6S5.5 4.3 6.5 4.3 8.3 5.1 8.3 6 7.5 7.7 6.5 7.7zM19 19h-3v-5.3c0-1.3-.5-2.1-1.6-2.1-1.2 0-1.9.8-1.9 2.1V19h-3V9h3v1.4c.4-.7 1.5-1.6 3.1-1.6 2.3 0 3.5 1.4 3.5 4.2V19z"/></svg>
            </a>
            <a href="https://twitter.com/chvarun" className="bd-social-link" title="X / Twitter" target="_blank" rel="noreferrer">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
            </a>
            <a href="mailto:varun30ec4@gmail.com" className="bd-social-link" title="Email">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
            </a>
          </div>
        </div>

        {related.length > 0 && (
          <>
            <div className="bd-related-label">More like this</div>
            <div className="bd-related-grid">
              {related.map(r => (
                <Link key={r.slug} to={`/blog/${r.slug}`} className="bd-related-card">
                  <img src={r.image} alt={r.title} className="bd-related-thumb" loading="lazy" />
                  <div className="bd-related-meta">{r.date} · {r.reading} read</div>
                  <div className="bd-related-title">{r.title}</div>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
