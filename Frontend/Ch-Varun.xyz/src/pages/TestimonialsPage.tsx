import type { Testimonial } from '../lib/api';
import Avatar from '../components/ui/Avatar';

// Rendered only when the parent has a non-empty list (see App.MainLayout).
export default function TestimonialsPage({ testimonials }: { testimonials: Testimonial[] }) {
  if (testimonials.length === 0) return null;
  return (
    <div className="exp">
      <div className="head">
        <h2>Testimonials</h2>
        <p className="sub">What people say about working with me</p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20, padding: '1rem 0 2rem' }}>
        {testimonials.map(t => (
          <figure key={t.id} style={{ margin: 0, padding: 22, display: 'flex', flexDirection: 'column', gap: 16, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16 }}>
            <blockquote style={{ margin: 0, fontSize: 'var(--text-sm)', lineHeight: 1.6, color: 'var(--color-text)' }}>
              &ldquo;{t.quote}&rdquo;
            </blockquote>
            <figcaption style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 'auto' }}>
              <Avatar name={t.name} url={t.avatar_url} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, color: 'var(--color-text)' }}>{t.name}</div>
                {(t.role || t.company) && (
                  <div style={{ fontSize: 12, color: 'var(--color-text-50)' }}>
                    {[t.role, t.company].filter(Boolean).join(' · ')}
                  </div>
                )}
                {t.link_url && (
                  <a href={t.link_url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: 'var(--color-accent)' }}>
                    View original
                  </a>
                )}
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
