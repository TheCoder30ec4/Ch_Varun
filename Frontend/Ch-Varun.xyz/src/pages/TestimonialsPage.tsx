import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import type { Testimonial } from '../lib/api';
import Avatar from '../components/ui/Avatar';

// Rendered only when the parent has a non-empty list (see App.MainLayout).
export default function TestimonialsPage({ testimonials }: { testimonials: Testimonial[] }) {
  const { pathname } = useLocation();
  const ref = useRef<HTMLDivElement>(null);
  const ready = testimonials.length > 0;
  // The section only exists once the fetch completes, after SiteLayout's own
  // deep-link scroll has already run, so scroll here when it first appears.
  useEffect(() => {
    if (!ready || pathname !== '/testimonials') return;
    const t = requestAnimationFrame(() => ref.current?.closest('[data-page-id]')?.scrollIntoView({ behavior: 'auto' }));
    return () => cancelAnimationFrame(t);
  }, [ready, pathname]);
  if (!ready) return null;
  return (
    <div className="exp" ref={ref}>
      <div className="head">
        <h2>Testimonials</h2>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20, padding: '1rem 0 2rem' }}>
        {testimonials.map(t => (
          <figure key={t.id} style={{ margin: 0, padding: 22, display: 'flex', flexDirection: 'column', gap: 16, background: '#111113', border: '1px solid var(--color-border-light)', borderRadius: 'var(--radius-md)' }}>
            <blockquote style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 'var(--text-lg)', lineHeight: 1.45, color: 'var(--color-text)' }}>
              &ldquo;{t.quote}&rdquo;
            </blockquote>
            <figcaption style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 'auto' }}>
              <Avatar name={t.name} url={t.avatar_url} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, color: 'var(--color-text)' }}>{t.name}</div>
                {(t.role || t.company) && (
                  <div style={{ fontSize: 13, color: 'var(--color-text-50)' }}>
                    {[t.role, t.company].filter(Boolean).join(', ')}
                  </div>
                )}
                {t.link_url && (
                  <a href={t.link_url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13, color: 'var(--color-accent)', display: 'inline-block', padding: '8px 0' }}>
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
