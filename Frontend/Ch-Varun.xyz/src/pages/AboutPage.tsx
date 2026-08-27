import { useMemo, useRef, createRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import RabbitPet, { type RabbitTarget } from '../components/ui/rabbit-pet';
import { GitHubCalendar } from 'react-github-calendar';
const isMobile = () => typeof window !== 'undefined' && window.innerWidth < 768;
import { HorizontalExperience } from '../components/ui/horizontal-experience';
import { useAboutSnapshot } from '../lib/content';
import { resolveUrl } from '../lib/api';
import heroAsset from '../assets/Hero-Assest.webp';

const FALLBACK_CONTENT =
  "## I'm Varun — an AI engineer\n\nbuilding intelligent systems at HashedIn by Deloitte, shipping AI solutions into Fortune 500 client environments used by thousands of developers.\n\nI've engineered enterprise OAuth2 + LLM gateway infrastructure, built observability pipelines handling 1M+ weekly logs at <50ms overhead, and designed multi-agent systems that cut content generation time by 80%. Outside client work, I built AgentV2 (a reflection-loop agent framework, 5,000+ PyPI downloads) and OneForAll MCP Server (open source under GPL v3). B.Tech in Computer and Communication Engineering, Amrita Vishwa Vidyapeetham (2025). Stack: Python, TypeScript, React, FastAPI, LangGraph, MCP, GCP/AWS/Azure. Open to AI Engineer roles — Bengaluru, Hyderabad, or remote.";

export default function AboutPage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const bioRef = useRef<HTMLDivElement>(null);
  const metaRef = useRef<HTMLDivElement>(null);
  const portraitRef = useRef<HTMLImageElement>(null);
  const githubCalendarRef = useRef<HTMLDivElement>(null);
  const { about, experiences } = useAboutSnapshot();

  const experienceRefs = useMemo(() => {
    return experiences.map(() => createRef<HTMLDivElement>());
  }, [experiences]);

  // Rabbit's tour. Order is just the seed list — the rabbit picks the next
  // platform randomly, so it ends up bouncing all over the about section.
  const targets: RabbitTarget[] = useMemo(
    () => [
      { kind: 'element', ref: bioRef },
      { kind: 'element', ref: metaRef },
      { kind: 'element', ref: portraitRef },
      { kind: 'element' as const, ref: githubCalendarRef },
      ...experienceRefs.map((ref) => ({ kind: 'element' as const, ref })),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [experienceRefs],
  );

  const portraitSrc = resolveUrl(about?.photo) ?? heroAsset;

  return (
    <div className="about" ref={stageRef} style={{ position: 'relative' }}>
      {/* Left column — bio */}
      <div>
        <div className="lead md-content" ref={bioRef}>
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {about?.content || FALLBACK_CONTENT}
          </ReactMarkdown>
        </div>

        <div className="meta-line" ref={metaRef}>
          <div>
            Based in{' '}
            <strong style={{ color: 'var(--color-text)' }}>Hyderabad, IN</strong>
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
            ref={portraitRef}
            src={portraitSrc}
            alt="Varun Chaduvula"
          />
          <span className="label">Ch Varun</span>
          <span className="frame-tag">2026</span>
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
