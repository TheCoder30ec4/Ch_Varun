import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useExperience } from '../lib/content';

export default function ExperienceDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { experience: exp, loading } = useExperience(slug);

  useEffect(() => {
    if (exp) {
      document.title = `${exp.title} — ${exp.role} | Ch Varun`;
    }
    return () => { document.title = 'Varun Chaduvula (Ch Varun) | AI Engineer & Software Developer — Hyderabad'; };
  }, [exp]);

  if (loading) {
    return <div style={{ minHeight: '100vh', background: '#0a0a0a' }} />;
  }

  if (!exp) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0a0a' }}>
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontFamily: 'var(--font-mono)', color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Not found</p>
          <button className="go-back" onClick={() => navigate(-1)} style={{ marginTop: '1rem', background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>← Go back</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg, #0a0a0a)', color: 'var(--color-text, #fff)' }}>
      <style>{`
        .exp-detail-hero {
          width: 100%;
          height: 360px;
          object-fit: cover;
          display: block;
          filter: brightness(0.55);
        }
        .exp-detail-hero-placeholder {
          width: 100%;
          height: 360px;
          background: linear-gradient(135deg, #111 0%, #1c1210 50%, #0e0e14 100%);
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          overflow: hidden;
        }
        .exp-detail-hero-letter {
          font-family: var(--font-display);
          font-size: clamp(6rem, 15vw, 12rem);
          color: rgba(255,255,255,0.04);
          user-select: none;
          line-height: 1;
        }
        .exp-detail-back {
          position: fixed;
          top: 1.5rem;
          left: 1.5rem;
          z-index: 100;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          background: rgba(0,0,0,0.5);
          border: 1px solid rgba(255,255,255,0.1);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          padding: 0.5rem 1rem;
          border-radius: 100px;
          cursor: pointer;
          font-family: var(--font-mono);
          font-size: 0.72rem;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: rgba(255,255,255,0.6);
          transition: color 0.2s, border-color 0.2s, background 0.2s;
        }
        .exp-detail-back:hover {
          color: #fff;
          border-color: rgba(255,255,255,0.25);
          background: rgba(0,0,0,0.7);
        }
        .exp-detail-body {
          max-width: 780px;
          margin: 0 auto;
          padding: 3rem 2rem 6rem;
        }
        .exp-detail-tag {
          font-family: var(--font-mono);
          font-size: 0.7rem;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: #f0b429;
          margin-bottom: 0.75rem;
        }
        .exp-detail-title {
          font-family: var(--font-display);
          font-size: clamp(2rem, 5vw, 3.5rem);
          font-weight: 400;
          line-height: 1.05;
          letter-spacing: -0.025em;
          color: var(--color-text, #fff);
          margin-bottom: 2rem;
        }
        .exp-detail-divider {
          width: 100%;
          height: 1px;
          background: rgba(255,255,255,0.07);
          margin-bottom: 2rem;
        }
        .exp-detail-desc {
          font-size: 1rem;
          line-height: 1.8;
          color: rgba(255,255,255,0.5);
          margin-bottom: 3rem;
          max-width: 620px;
        }
        .exp-detail-projects-label {
          font-family: var(--font-mono);
          font-size: 0.68rem;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: rgba(255,255,255,0.6);
          margin-bottom: 1.25rem;
        }
        .exp-detail-project {
          border-top: 1px solid rgba(255,255,255,0.06);
          padding: 1.25rem 0;
          display: grid;
          grid-template-columns: 1fr;
          gap: 0.4rem;
        }
        .exp-detail-project:last-child {
          border-bottom: 1px solid rgba(255,255,255,0.06);
        }
        .exp-detail-project-name {
          font-family: var(--font-display);
          font-size: 1.05rem;
          color: var(--color-text, #fff);
          font-weight: 400;
        }
        .exp-detail-project-desc {
          font-size: 0.9rem;
          line-height: 1.65;
          color: rgba(255,255,255,0.6);
        }
        @media (max-width: 640px) {
          .exp-detail-body { padding: 2rem 1.25rem 4rem; }
          .exp-detail-hero, .exp-detail-hero-placeholder { height: 220px; }
        }
      `}</style>

      {/* Fixed back button */}
      <button className="exp-detail-back" onClick={() => navigate(-1)}>
        ← Back
      </button>

      {/* Hero image or placeholder */}
      {exp.image
        ? <img src={exp.image} alt={exp.role} className="exp-detail-hero" />
        : (
          <div className="exp-detail-hero-placeholder">
            <span className="exp-detail-hero-letter">{exp.role.charAt(0)}</span>
          </div>
        )
      }

      <div className="exp-detail-body">
        <div className="exp-detail-tag">{exp.year} · {exp.role}</div>
        <h1 className="exp-detail-title">{exp.title}</h1>
        <div className="exp-detail-divider" />

        {exp.description && (
          <p className="exp-detail-desc">{exp.description}</p>
        )}

        {exp.projects && exp.projects.length > 0 && (
          <>
            <div className="exp-detail-projects-label">Projects</div>
            {exp.projects.map((p, i) => (
              <div key={i} className="exp-detail-project">
                <div className="exp-detail-project-name">{p.name}</div>
                <div className="exp-detail-project-desc">{p.description}</div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
