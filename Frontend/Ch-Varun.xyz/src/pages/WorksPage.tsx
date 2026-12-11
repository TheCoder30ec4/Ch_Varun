import { useWorks } from '../lib/content';

export default function WorksPage() {
  const { works } = useWorks();

  return (
    <div className="exp">
      {/* Header */}
      <div className="head">
        <h2>
          My Works
        </h2>
        <p className="sub">
          Building intelligent systems from concept to production
        </p>
      </div>

      {/* Timeline */}
      <div className="timeline">
        {works.length === 0 && (
          <p style={{ color: 'var(--color-text-50)', fontSize: 'var(--text-sm)', padding: 'var(--space-8) 0' }}>
            Projects coming soon.
          </p>
        )}
        {works.map((work, idx) => (
          <div className={`entry${idx === 0 ? ' active' : ''}`} key={idx}>
            <div className="year"></div>
            <div className="body">
              <div className="info">
                <h3>{work.title}</h3>
                <p className="role">{work.role}</p>
                <p>{work.desc}</p>
                <ul>
                  {work.bullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
                <div className="tags">
                  {work.tags.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
              </div>
              {work.link ? (
                <a className="visual" href={work.link} target="_blank" rel="noopener noreferrer" aria-label={`Open ${work.title} (new tab)`}>
                  {work.image && <img src={work.image} alt={`${work.title} landing page`} loading="lazy" />}
                  <span className="v-tag">Visit site ↗</span>
                </a>
              ) : (
                <div className="visual">
                  {work.image && <img src={work.image} alt={work.title} loading="lazy" />}
                  <span className="v-tag">Preview</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div style={{ marginTop: '4rem', textAlign: 'center', paddingBottom: '2rem' }}>
        <a 
          className="works-github-link"
          href="https://github.com/thecoder30ec4" 
          target="_blank" 
          rel="noopener noreferrer"
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 'var(--text-sm)',
            color: 'var(--color-accent)',
            textDecoration: 'none',
            letterSpacing: 'var(--tracking-wide)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.5rem 1rem',
            border: '1px solid var(--color-border)',
            borderRadius: '4px',
            transition: 'all var(--ease-default)'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'var(--color-accent)';
            e.currentTarget.style.background = 'rgba(212, 175, 55, 0.05)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'var(--color-border)';
            e.currentTarget.style.background = 'transparent';
          }}
        >
          Checkout more at my GitHub ↗
        </a>
      </div>
    </div>
  );
}
