import { useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { blogs } from '../data/blogs';

function setMeta(property: string, content: string) {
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
  const blog = blogs.find(b => b.slug === slug);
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
      // Restore defaults on unmount
      document.title = 'Varun Chaduvula (Ch Varun) | AI Engineer & Software Developer — Hyderabad';
      setMeta('og:title', 'Varun Chaduvula (Ch Varun) — AI Engineer & Software Developer');
      setMeta('og:description', 'AI Engineer building LLM-powered apps, ML pipelines, and cloud systems. Based in Hyderabad, India.');
      setMeta('og:image', 'https://ch-varun.xyz/preview.png');
      setMeta('og:type', 'profile');
      setMeta('og:url', 'https://ch-varun.xyz');
      setMeta('twitter:title', 'Varun Chaduvula (Ch Varun) — AI Engineer & Software Developer');
      setMeta('twitter:description', 'AI Engineer building LLM-powered apps, ML pipelines, and cloud systems.');
      setMeta('twitter:image', 'https://ch-varun.xyz/preview.png');
      const canonical2 = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (canonical2) canonical2.setAttribute('href', 'https://ch-varun.xyz/');
      // Remove injected tag metas and schema
      document.querySelectorAll('meta[data-blog-tag]').forEach(el => el.remove());
      if (schemaRef.current) { schemaRef.current.remove(); schemaRef.current = null; }
    };
  }, [blog]);

  if (!blog) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--color-bg, #0a0a0a)' }}>
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontFamily: 'var(--font-mono)', color: 'rgba(255,255,255,0.3)', fontSize: '0.8rem', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Blog not found</p>
          <button onClick={() => navigate(-1)} style={{ marginTop: '1rem', background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>← Go back</button>
        </div>
      </div>
    );
  }

  const related = blogs.filter(b => b.slug !== slug && b.category === blog.category).slice(0, 2);
  const paragraphs = blog.content.split('\n\n').filter(Boolean);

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
        .bd-meta-dot { color: rgba(255,255,255,0.2); font-size: 0.6rem; }
        .bd-meta-text { font-family: var(--font-mono); font-size: 0.68rem; letter-spacing: 0.08em; color: rgba(255,255,255,0.4); }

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

        .bd-related-label {
          font-family: var(--font-mono); font-size: 0.68rem;
          letter-spacing: 0.14em; text-transform: uppercase;
          color: rgba(255,255,255,0.25); margin-bottom: 1.25rem;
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
        .bd-related-meta { font-family: var(--font-mono); font-size: 0.65rem; letter-spacing: 0.1em; text-transform: uppercase; color: rgba(255,255,255,0.3); margin-bottom: 0.5rem; }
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
        {paragraphs.map((p, i) => (
          <p key={i} className="bd-paragraph">{p}</p>
        ))}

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
