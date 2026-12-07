import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useBlogs } from '../lib/content';

const categories = ['All', 'AI/ML', 'Tech', 'DevOps'];
const PREVIEW_COUNT = 6;

export default function BlogsPage() {
  const [active, setActive] = useState('All');
  const navigate = useNavigate();
  const { blogs } = useBlogs();

  const filtered = active === 'All' ? blogs : blogs.filter(b => b.category === active);
  const visible = filtered.slice(0, PREVIEW_COUNT);

  return (
    <div className="blogs">
      <div className="head">
        <h2>
          <span className="num">{blogs.length} articles</span>
          Latest Articles
        </h2>
        <div className="filters">
          {categories.map(c => (
            <button key={c} className={c === active ? 'active' : ''} onClick={() => setActive(c)}>
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="blog-grid">
        {visible.map(blog => (
          <article
            className="blog-card"
            key={blog.slug}
            style={{ cursor: 'pointer' }}
            onClick={() => navigate(`/blog/${blog.slug}`)}
          >
            <div className="img">
              <img src={blog.image} alt={blog.title} loading="lazy" />
            </div>
            <div className="row">
              {blog.tags.map(t => <span className="tag" key={t}>{t}</span>)}
              <span>{blog.reading}</span>
            </div>
            <h4>{blog.title}</h4>
            <p>{blog.excerpt}</p>
          </article>
        ))}
      </div>

      {/* View all link */}
      <div style={{ marginTop: '2.5rem', textAlign: 'center' }}>
        <Link
          className="view-all-link"
          to="/blogs"
          style={{
            fontFamily: 'var(--font-mono)', fontSize: '0.72rem',
            letterSpacing: '0.1em', textTransform: 'uppercase',
            color: 'rgba(255,255,255,0.6)', textDecoration: 'none',
            border: '1px solid rgba(255,255,255,0.1)',
            padding: '0.6rem 1.4rem', borderRadius: '100px',
            transition: 'color 0.2s, border-color 0.2s',
            display: 'inline-block',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLElement).style.color = '#fff';
            (e.currentTarget as HTMLElement).style.borderColor = 'rgba(255,255,255,0.25)';
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.4)';
            (e.currentTarget as HTMLElement).style.borderColor = 'rgba(255,255,255,0.1)';
          }}
        >
          View all {blogs.length} articles →
        </Link>
      </div>
    </div>
  );
}
