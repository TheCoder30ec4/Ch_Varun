import { type RefObject, useCallback, useRef, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export interface ExperienceProject {
  name: string;
  description: string;
}

export interface ExperienceItem {
  slug: string;
  year: string;
  title: string;
  role: string;
  logo?: string;
  image?: string;
  location?: string;
  industry?: string;
  website?: string;
  description?: string;
  projects?: ExperienceProject[];
}

interface HorizontalExperienceProps {
  experiences: ExperienceItem[];
  itemRefs?: RefObject<HTMLDivElement | null>[];
}

const COLS = 3;
const DOT_R = 5;
const DURATION = 3400;
const LOGO_W = 56;
const LOGO_H = 56;
const LOGO_BR = 28;

export function HorizontalExperience({ experiences, itemRefs }: HorizontalExperienceProps) {
  const rows: ExperienceItem[][] = [];
  for (let i = 0; i < experiences.length; i += COLS) {
    rows.push(experiences.slice(i, i + COLS));
  }

  const containerRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const logoRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [svg, setSvg] = useState<{
    pathD: string;
    totalLen: number;
    w: number;
    h: number;
    dots: { wx: number; wy: number; lx: number; ly: number; tFrac: number }[];
  } | null>(null);

  const [litDots, setLitDots] = useState<boolean[]>([]);
  const [triggered, setTriggered] = useState(false);
  const navigate = useNavigate();

  const rowCount = Math.ceil(experiences.length / COLS);

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const cRect = container.getBoundingClientRect();
    if (cRect.width === 0) return;
    const W = cRect.width;

    const rowTops: number[] = [];
    const rowHeights: number[] = [];
    for (let ri = 0; ri < rowCount; ri++) {
      const el = cardRefs.current[ri * COLS];
      if (el) {
        const r = el.getBoundingClientRect();
        rowTops.push(r.top - cRect.top);
        rowHeights.push(r.height);
      }
    }
    if (rowTops.length === 0) return;

    const totalH = rowTops[rowTops.length - 1] + rowHeights[rowHeights.length - 1];
    const rowGap = rowTops.length > 1 ? rowTops[1] - rowTops[0] : 120;
    const R = Math.min(rowGap / 2, 60);

    let d = `M 0 ${rowTops[0]}`;
    for (let ri = 0; ri < rowTops.length; ri++) {
      const y = rowTops[ri];
      const goRight = ri % 2 === 0;
      if (goRight) d += ` L ${W} ${y}`;
      else d += ` L 0 ${y}`;
      if (ri < rowTops.length - 1) {
        const ny = rowTops[ri + 1];
        if (goRight) d += ` A ${R} ${R} 0 1 1 ${W} ${ny}`;
        else d += ` A ${R} ${R} 0 1 0 0 ${ny}`;
      }
    }

    const dots = logoRefs.current.map((logoEl, i) => {
      const cardEl = cardRefs.current[i];
      if (!logoEl || !cardEl) return null;
      const lr = logoEl.getBoundingClientRect();
      const cr = cardEl.getBoundingClientRect();
      const wx = lr.left - cRect.left + lr.width / 2;
      const wy = cr.top - cRect.top;
      const lx = wx;
      const ly = lr.top - cRect.top;
      return { wx, wy, lx, ly, tFrac: 0 };
    }).filter(Boolean) as { wx: number; wy: number; lx: number; ly: number; tFrac: number }[];

    setSvg({ pathD: d, totalLen: 0, w: W, h: totalH, dots });
    setTriggered(true);
  }, [rowCount]);

  // Compute tFrac after pathD changes
  const pathD = svg?.pathD;
  useEffect(() => {
    if (!pathD || !pathRef.current) return;
    const pathEl = pathRef.current;
    const totalLen = pathEl.getTotalLength();
    if (totalLen === 0) return;
    // getTotalLength only exists once the path is committed to the DOM, so this
    // measurement can't be derived during render.
    setSvg(prev => prev && ({ ...prev, totalLen, dots: prev.dots.map(dp => {
      let best = 0, bestDist = Infinity;
      for (let s = 0; s <= 400; s++) {
        const len = (s / 400) * totalLen;
        const pt = pathEl.getPointAtLength(len);
        const dist = Math.hypot(pt.x - dp.wx, pt.y - dp.wy);
        if (dist < bestDist) { bestDist = dist; best = len; }
      }
      return { ...dp, tFrac: best / totalLen };
    }) }));
  }, [pathD]);

  // Intersection observer — fires animation on scroll into view
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setTriggered(true); io.disconnect(); } },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Dot lighting animation — depends on triggered
  const svgDots = svg?.dots;
  const totalLen = svg?.totalLen ?? 0;
  const expCount = experiences.length;
  useEffect(() => {
    if (!svgDots || totalLen === 0 || !triggered) return;
    const newLit: boolean[] = new Array(expCount).fill(false);
    let first = true;
    let start: number | null = null;
    let raf: number;
    const tick = (ts: number) => {
      if (!start) start = ts;
      const progress = Math.min((ts - start) / DURATION, 1);
      let changed = first;
      first = false;
      svgDots.forEach((dp, i) => {
        if (!newLit[i] && dp.tFrac <= progress) { newLit[i] = true; changed = true; }
      });
      if (changed) setLitDots([...newLit]);
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [svgDots, totalLen, triggered, expCount]);

  // Measure on mount + resize
  useEffect(() => {
    const id = requestAnimationFrame(() => measure());
    const ro = new ResizeObserver(() => measure());
    if (containerRef.current) ro.observe(containerRef.current);
    return () => { cancelAnimationFrame(id); ro.disconnect(); };
  }, [measure]);


  let flatIndex = 0;

  return (
    <div
      ref={containerRef}
      style={{ gridColumn: '1 / -1', marginTop: 'var(--space-4)', width: '100%', position: 'relative' }}
    >
      <style>{`
        @keyframes sl-draw { to { stroke-dashoffset: 0; } }
        @keyframes sl-dot-pop {
          0%   { transform: scale(1);   opacity: 0.4; }
          50%  { transform: scale(2.2); opacity: 1; }
          100% { transform: scale(1);   opacity: 1; }
        }
        @keyframes sl-logo-glow {
          0%   { box-shadow: 0 0 0px 0px #f0b42900; }
          40%  { box-shadow: 0 0 18px 6px #f0b42999; }
          100% { box-shadow: 0 0 10px 3px #f0b42966; }
        }
        .sl-row-inner {
          display: grid;
          grid-template-columns: repeat(${COLS}, 1fr);
          width: 100%;
        }
        @media (min-width:1024px) {
          .sl-row-inner.reverse .sl-card:nth-child(1) { grid-column: 3; }
          .sl-row-inner.reverse .sl-card:nth-child(2) { grid-column: 2; }
          .sl-row-inner.reverse .sl-card:nth-child(3) { grid-column: 1; }
        }
        .sl-card {
          position: relative;
          padding: 0 1.5rem 2.5rem 1.5rem;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          cursor: pointer;
        }
        .sl-card:hover .sl-logo-wrap {
          border-color: rgba(240,180,41,0.4);
          box-shadow: 0 0 12px 2px #f0b42933;
        }
        .sl-logo-wrap {
          width: ${LOGO_W}px;
          height: ${LOGO_H}px;
          border-radius: ${LOGO_BR}px;
          background: var(--color-line);
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 1px solid var(--color-border);
          flex-shrink: 0;
          transition: box-shadow 0.3s ease, border-color 0.3s ease;
          position: relative;
          z-index: 3;
        }
        .sl-logo-wrap.lit {
          border-color: #f0b42988;
          animation: sl-logo-glow 0.6s ease-out forwards;
          box-shadow: 0 0 10px 3px #f0b42966;
        }
        .sl-logo-wrap img { width:100%; height:100%; object-fit:cover; }
        .sl-logo-letter { font-family:var(--font-display); font-size:1.2rem; color:var(--color-text-50); }
        .sl-info { margin-top: 0.75rem; }
        .sl-meta {
          font-family:var(--font-mono); font-size:var(--text-xs);
          letter-spacing:var(--tracking-wider); text-transform:uppercase;
          color:var(--color-text-50); margin-bottom:var(--space-2);
        }
        .sl-title {
          font-family:var(--font-display); font-size:clamp(1rem,1.1vw,1.15rem);
          font-weight:400; line-height:1.15; letter-spacing:-.005em;
          color:var(--color-text); margin-bottom:var(--space-2);
        }
        .sl-role {
          font-family:var(--font-mono); font-size:var(--text-xs);
          letter-spacing:var(--tracking-wide); text-transform:uppercase;
          color:var(--color-accent); margin-top:var(--space-2);
        }
        @media (max-width:767px) {
          .sl-row-inner { grid-template-columns: 1fr; }
          .sl-row-inner.reverse .sl-card { grid-column: auto; }
          .sl-card { padding: 0 1rem 2rem 1rem; }
        }
        @media (min-width:768px) and (max-width:1023px) {
          .sl-row-inner { grid-template-columns: repeat(2, 1fr); }
          .sl-row-inner.reverse .sl-card:nth-child(1) { grid-column: 2; }
          .sl-row-inner.reverse .sl-card:nth-child(2) { grid-column: 1; }
        }
      `}</style>

      <h3 style={{
        fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)',
        letterSpacing: 'var(--tracking-wider)', textTransform: 'uppercase',
        color: 'var(--color-text-50)', marginBottom: 'var(--space-8)',
      }}>
        Experience
      </h3>

      {/* SVG wire overlay */}
      <svg
        className="sl-wire-svg"
        style={{
          position: 'absolute', top: 0, left: 0,
          width: '100%', height: svg ? svg.h : 0,
          overflow: 'visible', pointerEvents: 'none', zIndex: 2,
        }}
      >
        <defs>
          <filter id="sl-green-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <filter id="sl-gold-glow" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        <path ref={pathRef} d={svg?.pathD ?? ''} stroke="none" fill="none" style={{ visibility: 'hidden' }} />

        {svg && (
          <>
            <path d={svg.pathD} stroke="rgba(255,255,255,0.07)" strokeWidth="1.5" fill="none" />

            {svg.totalLen > 0 && triggered && (
              <>
                <path
                  key={`${svg.pathD + svg.totalLen}-glow`}
                  d={svg.pathD}
                  stroke="#39ff14"
                  strokeWidth="9"
                  opacity="0.45"
                  fill="none"
                  filter="url(#sl-green-glow)"
                  strokeDasharray={svg.totalLen}
                  strokeDashoffset={svg.totalLen}
                  style={{ animation: `sl-draw ${DURATION}ms cubic-bezier(0.35,0,0.65,1) forwards` }}
                />
                <path
                  key={svg.pathD + svg.totalLen}
                  d={svg.pathD}
                  stroke="#39ff14"
                  strokeWidth="2"
                  fill="none"
                  filter="url(#sl-green-glow)"
                  strokeDasharray={svg.totalLen}
                  strokeDashoffset={svg.totalLen}
                  style={{ animation: `sl-draw ${DURATION}ms cubic-bezier(0.35,0,0.65,1) forwards` }}
                />
              </>
            )}

            {svg.dots.map((dp, i) => (
              <g key={i}>
                <line
                  x1={dp.wx} y1={dp.wy} x2={dp.lx} y2={dp.ly}
                  stroke={litDots[i] ? '#f0b429' : 'rgba(255,255,255,0.1)'}
                  strokeWidth="1.2"
                  filter={litDots[i] ? 'url(#sl-gold-glow)' : undefined}
                  style={{ transition: 'stroke 0.25s ease' }}
                />
                <circle
                  cx={dp.wx} cy={dp.wy} r={DOT_R}
                  fill={litDots[i] ? '#f0b429' : '#111'}
                  stroke={litDots[i] ? '#f0b429' : 'rgba(255,255,255,0.2)'}
                  strokeWidth="1"
                  filter={litDots[i] ? 'url(#sl-gold-glow)' : undefined}
                  style={{
                    transition: 'fill 0.15s ease, stroke 0.15s ease',
                    transformOrigin: `${dp.wx}px ${dp.wy}px`,
                    animation: litDots[i] ? 'sl-dot-pop 0.35s ease-out forwards' : undefined,
                  }}
                />
              </g>
            ))}
          </>
        )}
      </svg>

      {/* Cards */}
      <div>
        {rows.map((row, rowIdx) => {
          const startFlatIdx = flatIndex;
          flatIndex += row.length;
          return (
            <div key={rowIdx} className={`sl-row-inner${rowIdx % 2 === 1 ? ' reverse' : ''}`}>
              {row.map((exp, colIdx) => {
                const fi = startFlatIdx + colIdx;
                return (
                  <div
                    key={fi}
                    className="sl-card"
                    onClick={() => navigate(`/experience/${exp.slug}`)}
                    ref={el => {
                      cardRefs.current[fi] = el;
                      if (itemRefs?.[fi]) {
                        (itemRefs[fi] as React.MutableRefObject<HTMLDivElement | null>).current = el;
                      }
                    }}
                  >
                    <div style={{ height: 24 }} />
                    <div
                      className={`sl-logo-wrap${litDots[fi] ? ' lit' : ''}`}
                      ref={el => { logoRefs.current[fi] = el; }}
                    >
                      {exp.logo
                        ? <img src={exp.logo} alt={exp.role} />
                        : <span className="sl-logo-letter">{exp.role.charAt(0)}</span>
                      }
                    </div>
                    <div className="sl-info">
                      <div className="sl-meta">{exp.year}</div>
                      <div className="sl-title">{exp.title}</div>
                      <div className="sl-role">{exp.role}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

    </div>
  );
}
