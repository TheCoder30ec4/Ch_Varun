import { useAboutSnapshot } from '../lib/content';
import { ImpactExperience } from '../components/ui/impact-experience';

/**
 * Career timeline — its own section rather than a tail on the About page, so
 * the "Experience" nav item actually leads here.
 */
export default function ExperiencePage() {
  const { experiences } = useAboutSnapshot();

  return (
    <div className="exp">
      <div className="head">
        <h2>Experience</h2>
        <p className="sub">Where I've worked and what I shipped</p>
      </div>

      {experiences.length === 0 ? (
        <p style={{ color: 'var(--color-text-50)', fontSize: 'var(--text-sm)', padding: 'var(--space-8) 0' }}>
          Experience coming soon.
        </p>
      ) : (
        <ImpactExperience experiences={experiences} />
      )}
    </div>
  );
}
