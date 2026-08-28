import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useBlogs, useSiteSettings } from '../lib/content';

const categories = ['All', 'AI/ML', 'Tech', 'DevOps'];

export default function BlogsListPage() {
  const [active, setActive] = useState('All');
  const { blogs } = useBlogs();
  const { settings } = useSiteSettings();
  const filtered = active === 'All' ? blogs : blogs.filter(b => b.category === active);

  useEffect(() => {
    document.title = 'Engineering Blog | Ch Varun — AI Engineer';
    return () => { document.title = 'Varun Chaduvula (Ch Varun) | AI Engineer & Software Developer — Hyderabad'; };
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg, #0a0a0a)', color: 'var(--color-text, #fff)' }}>
      <style>{`
        .bll-back {
          position: fixed; top: 1.5rem; left: 1.5rem; z-index: 100;
          display: flex; align-items: center; gap: 0.5rem;
          background: rgba(0,0,0,0.55); border: 1px solid rgba(255,255,255,0.1);
          backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
          padding: 0.5rem 1rem; border-radius: 100px; cursor: pointer;
          font-family: var(--font-mono); font-size: 0.72rem;
          letter-spacing: 0.08em; text-transform: uppercase;
          color: rgba(255,255,255,0.6); transition: color 0.2s, border-color 0.2s;
          text-decoration: none;
        }
        .bll-back:hover { color: #fff; border-color: rgba(255,255,255,0.25); }

        .bll-header {
          padding: 6rem 2rem 3rem;
          max-width: 1100px; margin: 0 auto;
          display: flex; align-items: flex-end; justify-content: space-between;
          flex-wrap: wrap; gap: 1.5rem;
        }
        .bll-heading {
          font-family: var(--font-display);
          font-size: clamp(2.2rem, 5vw, 3.5rem);
          font-weight: 400; line-height: 1.05; letter-spacing: -0.025em;
        }
        .bll-count {
          font-family: var(--font-mono); font-size: 0.7rem;
          letter-spacing: 0.1em; text-transform: uppercase;
          color: rgba(255,255,255,0.3); display: block; margin-bottom: 0.4rem;
        }
        .bll-filters { display: flex; gap: 0.5rem; flex-wrap: wrap; }
        .bll-filter-btn {
          font-family: var(--font-mono); font-size: 0.7rem;
          letter-spacing: 0.08em; text-transform: uppercase;
          background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
          color: rgba(255,255,255,0.45); padding: 0.4rem 0.9rem; border-radius: 100px;
          cursor: pointer; transition: all 0.18s;
        }
        .bll-filter-btn:hover { background: rgba(255,255,255,0.09); color: rgba(255,255,255,0.8); }
        .bll-filter-btn.active {
          background: rgba(255,255,255,0.1); border-color: rgba(255,255,255,0.25); color: #fff;
        }

        .bll-divider { height: 1px; background: rgba(255,255,255,0.06); max-width: 1100px; margin: 0 auto 0; }

        .bll-grid {
          max-width: 1100px; margin: 0 auto;
          display: grid; grid-template-columns: repeat(3, 1fr);
          border-left: 1px solid rgba(255,255,255,0.06);
        }
        .bll-card {
          padding: 2rem; text-decoration: none; color: inherit;
          border-right: 1px solid rgba(255,255,255,0.06);
          border-bottom: 1px solid rgba(255,255,255,0.06);
          display: flex; flex-direction: column; gap: 0.75rem;
          transition: background 0.2s;
        }
        .bll-card:hover { background: rgba(255,255,255,0.025); }
        .bll-card-thumb {
          width: 100%; aspect-ratio: 16/9; object-fit: cover;
          border-radius: 6px; margin-bottom: 0.25rem;
          opacity: 0.75; transition: opacity 0.2s;
        }
        .bll-card:hover .bll-card-thumb { opacity: 0.92; }
        .bll-card-meta {
          font-family: var(--font-mono); font-size: 0.65rem;
          letter-spacing: 0.1em; text-transform: uppercase;
          color: rgba(255,255,255,0.28); display: flex; gap: 0.5rem; align-items: center;
        }
        .bll-card-dot { color: rgba(255,255,255,0.15); }
        .bll-card-tags { display: flex; gap: 0.35rem; flex-wrap: wrap; }
        .bll-card-tag {
          font-family: var(--font-mono); font-size: 0.6rem;
          letter-spacing: 0.08em; text-transform: uppercase;
          background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.08);
          padding: 0.2rem 0.5rem; border-radius: 100px; color: rgba(255,255,255,0.4);
        }
        .bll-card-title {
          font-family: var(--font-display); font-size: 1.05rem;
          font-weight: 400; line-height: 1.25; letter-spacing: -0.01em;
          color: rgba(255,255,255,0.85);
        }
        .bll-card-excerpt {
          font-size: 0.875rem; line-height: 1.65;
          color: rgba(255,255,255,0.38); flex: 1;
        }
        .bll-card-arrow {
          font-family: var(--font-mono); font-size: 0.7rem;
          color: rgba(255,255,255,0.2); letter-spacing: 0.05em;
          transition: color 0.2s, transform 0.2s; display: inline-block;
        }
        .bll-card:hover .bll-card-arrow { color: rgba(255,255,255,0.6); transform: translateX(4px); }

        @media (max-width: 767px) {
          .bll-grid { grid-template-columns: 1fr; }
          .bll-header { padding: 5rem 1.25rem 2rem; }
        }
        @media (min-width: 768px) and (max-width: 1023px) {
          .bll-grid { grid-template-columns: repeat(2, 1fr); }
        }
      `}</style>

      <Link to="/" className="bll-back">← Home</Link>

      <div className="bll-header">
        <div>
          {settings?.show_blog_count !== false && (
            <span className="bll-count">{filtered.length} articles</span>
          )}
          <h1 className="bll-heading">All Blogs</h1>
        </div>
        <div className="bll-filters">
          {categories.map(c => (
            <button
              key={c}
              className={`bll-filter-btn${active === c ? ' active' : ''}`}
              onClick={() => setActive(c)}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="bll-divider" />

      <div className="bll-grid">
        {filtered.map(blog => (
          <Link key={blog.slug} to={`/blog/${blog.slug}`} className="bll-card">
            <img src={blog.image} alt={blog.title} className="bll-card-thumb" loading="lazy" />
            <div className="bll-card-meta">
              <span>{blog.date}</span>
              <span className="bll-card-dot">·</span>
              <span>{blog.reading} read</span>
            </div>
            <div className="bll-card-tags">
              {blog.tags.map(t => <span key={t} className="bll-card-tag">{t}</span>)}
            </div>
            <div className="bll-card-title">{blog.title}</div>
            <div className="bll-card-excerpt">{blog.excerpt}</div>
            <span className="bll-card-arrow">Read →</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
