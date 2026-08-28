import type { FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../../lib/utils';
import type { ExperienceItem } from './horizontal-experience';

interface ExperienceRowProps {
  className?: string;
  company: string;
  tagline: string;
  period: string;
  position: string;
  location?: string;
  industry?: string;
  website?: string;
  image?: string;
  gradient: string;
  description: string[];
  onClick?: () => void;
}

// Hover wash used when an experience has no uploaded image.
const GRADIENTS = [
  'radial-gradient(120% 130% at 20% 40%, #ffd1e8 0%, #ff4d9d 30%, #ff8a3d 62%, #ffd88a 82%, #fdfaf5 100%)',
  'radial-gradient(120% 130% at 75% 30%, #ffe3c2 0%, #ffa14a 35%, #ff6b6b 68%, #ffd5b0 88%, #fdfaf5 100%)',
  'radial-gradient(120% 130% at 40% 70%, #d8e7ff 0%, #7aa5ff 32%, #b57bff 65%, #ffd4ef 85%, #fdfaf5 100%)',
];

const Field: FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <>
    <span className="text-sm text-[var(--color-text-50)] group-hover:text-neutral-700 transition-colors duration-300">
      {label}
    </span>
    <span className="text-sm font-semibold text-[var(--color-text)] group-hover:text-neutral-900 transition-colors duration-300">
      {children}
    </span>
  </>
);

const ExperienceRow: FC<ExperienceRowProps> = ({
  className,
  company,
  tagline,
  period,
  position,
  location,
  industry,
  website,
  image,
  gradient,
  description,
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={cn('xp-row group w-full', onClick && 'cursor-pointer', className)}
    >
      {image ? (
        <img
          src={image}
          alt=""
          loading="lazy"
          className="absolute top-0 left-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-300 ease-out"
        />
      ) : (
        <div
          aria-hidden
          className="absolute top-0 left-0 w-full h-full opacity-0 group-hover:opacity-100 transition-opacity duration-300 ease-out"
          style={{ background: gradient }}
        />
      )}

      {/* Company */}
      <div className="relative z-10">
        <h3 className="text-4xl font-bold leading-tight text-[var(--color-text)] group-hover:text-neutral-900 transition-colors duration-300">
          {company}
        </h3>
        <div className="mt-8 space-y-1">
          <p className="text-sm font-medium text-[var(--color-text-50)] group-hover:text-neutral-700 transition-colors duration-300">
            {tagline}
          </p>
          <p className="text-sm tabular-nums text-[var(--color-text-50)] group-hover:text-neutral-700 transition-colors duration-300">
            {period}
          </p>
        </div>
      </div>

      {/* Facts */}
      <div className="xp-facts relative z-10">
        <Field label="Position">{position}</Field>
        {location && <Field label="Location">{location}</Field>}
        {industry && <Field label="Industry">{industry}</Field>}
        {website && (
          <Field label="Website">
            <a
              href={website.startsWith('http') ? website : `https://${website}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              className="border-b border-current w-fit inline-flex items-center gap-1"
            >
              {website.replace(/^https?:\/\//, '')} <span className="text-xs">↗</span>
            </a>
          </Field>
        )}
      </div>

      {/* Description */}
      <div className="relative z-10 space-y-6">
        {description.map((para, i) => (
          <p
            key={i}
            className="leading-relaxed text-pretty text-[var(--color-text-70)] group-hover:text-neutral-800 transition-colors duration-300"
          >
            {para}
          </p>
        ))}
      </div>
    </div>
  );
};

export interface ImpactExperienceProps {
  experiences: ExperienceItem[];
}

export const ImpactExperience: FC<ImpactExperienceProps> = ({ experiences }) => {
  const navigate = useNavigate();

  return (
    <section className="impact-experience">
      <h2
        className="px-2 py-10 text-5xl md:text-6xl font-bold tracking-tight uppercase text-[var(--color-text)]"
        style={{ borderBottom: '1px solid var(--color-border-light)' }}
      >
        Experience
      </h2>

      {experiences.map((exp, i) => (
        <ExperienceRow
          key={exp.slug}
          company={exp.role}
          tagline={exp.title}
          period={exp.year}
          position={exp.title}
          location={exp.location}
          industry={exp.industry}
          website={exp.website}
          image={exp.image || undefined}
          gradient={GRADIENTS[i % GRADIENTS.length]}
          description={exp.description ? [exp.description] : []}
          onClick={() => navigate(`/experience/${exp.slug}`)}
          className={cn('rounded-xl', i > 0 && 'mt-3')}
        />
      ))}
    </section>
  );
};

export default ImpactExperience;
