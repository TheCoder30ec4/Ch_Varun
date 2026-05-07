import { useMemo, useRef, createRef } from 'react';
import RabbitPet, { type RabbitTarget } from '../components/ui/rabbit-pet';
import { GitHubCalendar } from 'react-github-calendar';
const isMobile = () => typeof window !== 'undefined' && window.innerWidth < 768;
import { HorizontalExperience } from '../components/ui/horizontal-experience';
import { experiences } from '../data/experiences';

const BIO_TEXT =
  "Passionate about crafting AI-driven solutions that solve real-world problems. I combine machine learning, automation, and cloud technologies to build systems that are both powerful and elegant — from concept to production.";

/**
 * Splits text into word/whitespace tokens. Real words become inline-block spans
 * tagged with `data-rabbit-word`, which RabbitPet's per-frame DOM repulsion
 * pushes aside when the rabbit is near. Whitespace is preserved as text nodes
 * so the paragraph still wraps naturally and CSS layout never shifts.
 */
function RabbitWords({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\s+)/).map((part, index) =>
        /^\s+$/.test(part) ? (
          part
        ) : (
          <span data-rabbit-word className="rabbit-word" key={`${part}-${index}`}>
            {part}
          </span>
        ),
      )}
    </>
  );
}

export default function AboutPage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const leadIntroRef = useRef<HTMLSpanElement>(null);
  const leadAccentRef = useRef<HTMLSpanElement>(null);
  const bioRef = useRef<HTMLParagraphElement>(null);
  const metaRef = useRef<HTMLDivElement>(null);
  const portraitRef = useRef<HTMLImageElement>(null);
  const githubCalendarRef = useRef<HTMLDivElement>(null);
  // experiences imported from shared data file

  const experienceRefs = useMemo(() => {
    return experiences.map(() => createRef<HTMLDivElement>());
  }, [experiences]);

  // Rabbit's tour. Order is just the seed list — the rabbit picks the next
  // platform randomly, so it ends up bouncing all over the about section.
  const targets: RabbitTarget[] = useMemo(
    () => [
      { kind: 'text', ref: leadIntroRef },
      { kind: 'text', ref: leadAccentRef },
      { kind: 'text', ref: bioRef, text: BIO_TEXT },
      { kind: 'text', ref: metaRef },
      { kind: 'element', ref: portraitRef },
      { kind: 'element' as const, ref: githubCalendarRef },
      ...experienceRefs.map((ref) => ({ kind: 'element' as const, ref })),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [experienceRefs],
  );

  return (
    <div className="about" ref={stageRef} style={{ position: 'relative' }}>
      {/* Left column — bio */}
      <div>
        <h2 className="lead">
          <span ref={leadIntroRef}>
            <RabbitWords text="I'm Varun — an AI engineer" />
          </span>
          <span ref={leadAccentRef} className="accent" style={{ display: 'block', marginTop: 'var(--space-2)' }}>
            <RabbitWords text="building intelligent systems" />
          </span>
        </h2>

        <p ref={bioRef}>
          <RabbitWords text={BIO_TEXT} />
        </p>

        <div className="meta-line" ref={metaRef}>
          <div>
            <RabbitWords text="Based in" />{' '}
            <strong style={{ color: 'var(--color-text)' }}>
              <RabbitWords text="Hyderabad, IN" />
            </strong>
          </div>
          <div className="pip" />
          <div>
            <span style={{ color: '#22c55e' }}>●</span>{' '}
            <strong style={{ color: 'var(--color-text)' }}>
              <RabbitWords text="Available" />
            </strong>{' '}
            <RabbitWords text="for work" />
          </div>
        </div>
      </div>

      {/* Right column — portrait + facts */}
      <div className="about-right">
        <div className="portrait">
          <img
            ref={portraitRef}
            src="https://ui-avatars.com/api/?name=Ch+Varun&background=1a1a1a&color=d4af37&size=400&font-size=0.35&bold=true"
            alt="Varun Chaduvula"
          />
          <span className="label">Ch Varun</span>
          <span className="frame-tag">2024</span>
        </div>

      </div>

      {/* GitHub Contributions — full-width row */}
      <div className="github-calendar-container" ref={githubCalendarRef} style={{ gridColumn: '1 / -1', marginTop: 'var(--space-4)', width: '100%', overflowX: 'auto' }}>
        <h3 style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)', letterSpacing: 'var(--tracking-wider)', textTransform: 'uppercase', color: 'var(--color-text-50)', marginBottom: 'var(--space-6)' }}>GitHub Contributions</h3>
        <div style={{ display: 'flex', gap: '2rem', width: 'max-content' }}>
          <GitHubCalendar
            username="thecoder30ec4"
            year={2025}
            colorScheme="dark"
            fontSize={12}
            blockSize={11}
            blockMargin={4}
            theme={{
              dark: ['rgba(255, 255, 255, 0.05)', '#144620', '#2ea043', '#39d353', '#69f052']
            }}
          />
          <GitHubCalendar
            username="thecoder30ec4"
            year={2026}
            colorScheme="dark"
            fontSize={12}
            blockSize={11}
            blockMargin={4}
            theme={{
              dark: ['rgba(255, 255, 255, 0.05)', '#144620', '#2ea043', '#39d353', '#69f052']
            }}
          />
        </div>
      </div>

      {/* Experience — Horizontal Timeline Component */}
      <HorizontalExperience experiences={experiences} itemRefs={experienceRefs} />

      {/* Pretext-driven rabbit hopping through text + elements. The rabbit
          internally uses @chenglou/pretext to measure each line of text and
          place hop platforms over the words. Per-frame DOM repulsion handles
          the actual word push-asides. */}
      {!isMobile() && <RabbitPet stageRef={stageRef} targets={targets} />}
    </div>
  );
}
