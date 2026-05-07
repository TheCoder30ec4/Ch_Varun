export default function WorksPage() {
  const works = [
    {
      title: 'AI Product Builder',
      role: 'Startup Labs',
      desc: 'Led ML pipeline development and deployed production AI systems serving real-time inference at scale.',
      bullets: [
        'Built and deployed production ML pipelines end-to-end',
        'Designed RAG systems with LangChain and vector databases',
      ],
      tags: ['Python', 'TensorFlow', 'FastAPI'],
    },
    {
      title: 'Full Stack Dashboard',
      role: 'Digital Agency',
      desc: 'Built responsive web applications and optimized backend services for high-traffic products.',
      bullets: [
        'Developed React-based dashboards with real-time data',
        'Implemented REST APIs and database optimization',
      ],
      tags: ['React', 'Node.js', 'PostgreSQL'],
    },
    {
      title: 'Modernizing Legacy Systems',
      role: 'Web Solutions Inc',
      desc: 'Developed frontend features and contributed to legacy system modernization efforts.',
      bullets: [
        'Built reusable component libraries in React',
        'Migrated legacy jQuery codebases to modern stack',
      ],
      tags: ['JavaScript', 'React', 'CSS'],
    },
    {
      title: 'Open Source UI Kit',
      role: 'Personal Project',
      desc: 'A comprehensive, accessible UI component library built for modern React applications.',
      bullets: [
        'Designed over 40+ reusable accessible components',
        'Implemented strict TypeScript types and comprehensive documentation',
      ],
      tags: ['TypeScript', 'React', 'Tailwind', 'Framer Motion'],
    },
  ];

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
              <div className="visual">
                <span className="v-tag">Preview</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div style={{ marginTop: '4rem', textAlign: 'center', paddingBottom: '2rem' }}>
        <a 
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
