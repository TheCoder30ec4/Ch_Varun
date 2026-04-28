import CatPet from '../components/ui/cat-pet';

export default function AboutPage() {
  return (
    <div className="about">
      {/* Left column — bio */}
      <div>
        <h2 className="lead">
          I'm Varun — an AI engineer
          <span className="accent" style={{ display: 'block', marginTop: 'var(--space-2)' }}>
            building intelligent systems
          </span>
        </h2>

        <p>
          Passionate about crafting AI-driven solutions that solve real-world
          problems. I combine machine learning, automation, and cloud
          technologies to build systems that are both powerful and elegant —
          from concept to production.
        </p>

        {/* Playful cat that walks across, jumps on text, sleeps, yawns */}
        <CatPet />

        <div className="meta-line">
          <div>
            Based in <strong style={{ color: 'var(--color-text)' }}>Hyderabad, IN</strong>
          </div>
          <div className="pip" />
          <div>
            <span style={{ color: '#22c55e' }}>●</span>{' '}
            <strong style={{ color: 'var(--color-text)' }}>Available</strong> for work
          </div>
        </div>
      </div>

      {/* Right column — portrait + facts */}
      <div className="about-right">
        <div className="portrait">
          <img
            src="https://ui-avatars.com/api/?name=Ch+Varun&background=1a1a1a&color=d4af37&size=400&font-size=0.35&bold=true"
            alt="Varun Chaduvula"
          />
          <span className="label">Ch Varun</span>
          <span className="frame-tag">2024</span>
        </div>

        <div className="facts">
          {[
            { k: 'Years Building', v: '2+' },
            { k: 'Projects Shipped', v: '15+' },
            { k: 'Tools Mastered', v: '20+' },
            { k: 'Awards', v: '3' },
          ].map((f) => (
            <div className="fact" key={f.k}>
              <div className="k">{f.k}</div>
              <div className="v">{f.v}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Stack & Tools — full-width row */}
      <div className="skills">
        <h3>Stack &amp; Tools</h3>
        <div className="skill-grid">
          {[
            { name: 'Python', lvl: 'Advanced' },
            { name: 'PyTorch', lvl: 'Advanced' },
            { name: 'LangChain', lvl: 'Advanced' },
            { name: 'React', lvl: 'Advanced' },
            { name: 'AWS / GCP', lvl: 'Proficient' },
            { name: 'FastAPI', lvl: 'Proficient' },
            { name: 'Postgres', lvl: 'Proficient' },
            { name: 'Docker', lvl: 'Proficient' },
          ].map((s) => (
            <div className="chip" key={s.name}>
              {s.name}
              <span className="lvl">{s.lvl}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
