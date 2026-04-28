export default function WorksPage() {
  const experiences = [
    {
      year: '2023–24',
      title: 'AI Engineer',
      role: 'Tech Startup',
      desc: 'Led ML pipeline development and deployed production AI systems serving real-time inference at scale.',
      bullets: [
        'Built and deployed production ML pipelines end-to-end',
        'Designed RAG systems with LangChain and vector databases',
        'Reduced inference latency by 40% through model optimization',
      ],
      tags: ['Python', 'TensorFlow', 'AWS', 'FastAPI', 'LangChain'],
    },
    {
      year: '2022–23',
      title: 'Full Stack Developer',
      role: 'Digital Agency',
      desc: 'Built responsive web applications and optimized backend services for high-traffic products.',
      bullets: [
        'Developed React-based dashboards with real-time data',
        'Implemented REST APIs and database optimization',
        'Improved page load performance by 60%',
      ],
      tags: ['React', 'Node.js', 'PostgreSQL', 'Docker'],
    },
    {
      year: '2021–22',
      title: 'Junior Developer',
      role: 'Web Solutions Inc',
      desc: 'Developed frontend features and contributed to legacy system modernization efforts.',
      bullets: [
        'Built reusable component libraries in React',
        'Migrated legacy jQuery codebases to modern stack',
      ],
      tags: ['JavaScript', 'React', 'CSS', 'Git'],
    },
  ];

  return (
    <div className="exp">
      {/* Header */}
      <div className="head">
        <h2>
          <span className="num">{experiences.length} roles</span>
          Experience
        </h2>
        <p className="sub">
          Building intelligent systems from concept to production
        </p>
      </div>

      {/* Timeline */}
      <div className="timeline">
        {experiences.map((exp, idx) => (
          <div className={`entry${idx === 0 ? ' active' : ''}`} key={idx}>
            <div className="year">{exp.year}</div>
            <div className="body">
              <div className="info">
                <h3>{exp.title}</h3>
                <p className="role">{exp.role}</p>
                <p>{exp.desc}</p>
                <ul>
                  {exp.bullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
                <div className="tags">
                  {exp.tags.map((t) => (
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
    </div>
  );
}
