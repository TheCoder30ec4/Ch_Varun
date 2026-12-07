import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import {
  prepareWithSegments,
  walkLineRanges,
  type LayoutLineRange,
  type PreparedTextWithSegments,
  type PrepareOptions,
} from '@chenglou/pretext';

/**
 * Rabbit pet that hops between "platforms" — element refs and text-line endpoints
 * computed via @chenglou/pretext (no getBoundingClientRect inside the text body).
 *
 * Targets:
 *  - { kind: 'element', ref } → one platform = top of element
 *  - { kind: 'text', ref, font, lineHeight } → one platform per wrapped line,
 *    landing at the end-of-line x derived from pretext's line widths.
 */

type ElementTarget = {
  kind: 'element';
  ref: RefObject<HTMLElement | null>;
};
type TextTarget = {
  kind: 'text';
  ref: RefObject<HTMLElement | null>;
  text?: string;
};
export type RabbitTarget = ElementTarget | TextTarget;

const cssFontShorthand = (cs: CSSStyleDeclaration): string => {
  // Canvas accepts "[style] [weight] [size] [family]". Computed values are
  // already in absolute units (px) so this round-trips cleanly.
  const style = cs.fontStyle && cs.fontStyle !== 'normal' ? `${cs.fontStyle} ` : '';
  const weight = cs.fontWeight && cs.fontWeight !== '400' ? `${cs.fontWeight} ` : '';
  return `${style}${weight}${cs.fontSize} ${cs.fontFamily}`;
};

const numericCssPx = (value: string): number | null => {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n : null;
};

const pretextOptionsFromStyles = (cs: CSSStyleDeclaration): PrepareOptions => ({
  whiteSpace: cs.whiteSpace.includes('pre') ? 'pre-wrap' : 'normal',
  wordBreak: cs.wordBreak === 'keep-all' ? 'keep-all' : 'normal',
  letterSpacing: numericCssPx(cs.letterSpacing) ?? 0,
});

interface Platform {
  x: number; // relative to stage container
  y: number; // relative to stage container
  kind?: 'element' | 'text'; // used to weight hop selection toward divs
}
export type RabbitPosition = Platform;

interface RabbitPetProps {
  /** Stage element — rabbit is positioned absolutely inside this container. */
  stageRef: RefObject<HTMLElement | null>;
  targets: RabbitTarget[];
  onPositionChange?: (position: RabbitPosition) => void;
}

const RABBIT_W = 40;
const RABBIT_H = 32;

const fallbackRoute = (width: number, height: number): Platform[] => [
  { x: width * 0.16, y: height * 0.25 },
  { x: width * 0.46, y: height * 0.32 },
  { x: width * 0.24, y: height * 0.46 },
  { x: width * 0.56, y: height * 0.55 },
];

const dedupeRoute = (route: Platform[]): Platform[] => (
  route.filter((platform, index, all) => {
    if (index === 0) return true;
    const prev = all[index - 1];
    if (!prev) return true;
    return Math.hypot(platform.x - prev.x, platform.y - prev.y) > 10;
  })
);

const lineStartX = (
  baseX: number,
  contentWidth: number,
  lineWidth: number,
  textAlign: string,
): number => {
  if (textAlign === 'center') return baseX + Math.max(0, contentWidth - lineWidth) / 2;
  if (textAlign === 'right' || textAlign === 'end') return baseX + Math.max(0, contentWidth - lineWidth);
  return baseX;
};

const lineSegmentEnd = (line: LayoutLineRange): number => (
  line.end.graphemeIndex > 0 ? line.end.segmentIndex + 1 : line.end.segmentIndex
);

const textLinePlatforms = (
  prepared: PreparedTextWithSegments,
  line: LayoutLineRange,
  lineLeft: number,
  lineY: number,
): Platform[] => {
  const stops: Platform[] = [];
  let currentX = lineLeft;
  let wordStart: number | null = null;
  let wordEnd = lineLeft;
  const startSeg = line.start.segmentIndex;
  const endSeg = lineSegmentEnd(line);

  const flushWord = () => {
    if (wordStart === null) return;
    stops.push({ x: (wordStart + wordEnd) / 2, y: lineY });
    wordStart = null;
  };

  for (let i = startSeg; i < endSeg; i++) {
    const segment = prepared.segments[i];
    const width = prepared.widths[i];
    if (segment === undefined || width === undefined) continue;

    if (i === startSeg && line.start.graphemeIndex > 0) {
      currentX += width;
      continue;
    }

    if (segment.trim().length === 0) {
      flushWord();
      currentX += width;
      continue;
    }

    wordStart ??= currentX;
    wordEnd = currentX + width;
    currentX += width;
  }

  flushWord();

  if (stops.length > 0) return stops;

  const stopCount = Math.max(2, Math.ceil(line.width / 90) + 1);
  return Array.from({ length: stopCount }, (_, index) => {
    const fraction = index / (stopCount - 1);
    return {
      x: lineLeft + line.width * fraction,
      y: lineY,
    };
  });
};

const pretextPlatformsForElement = (el: HTMLElement, stageRect: DOMRect, sourceText?: string): Platform[] => {
  const rect = el.getBoundingClientRect();
  const text = (sourceText ?? el.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (!text || rect.width <= 0) return [];

  const styles = window.getComputedStyle(el);
  const fontSize = numericCssPx(styles.fontSize) ?? 16;
  const lineHeight = styles.lineHeight === 'normal'
    ? fontSize * 1.2
    : numericCssPx(styles.lineHeight) ?? fontSize * 1.2;
  const paddingLeft = numericCssPx(styles.paddingLeft) ?? 0;
  const paddingRight = numericCssPx(styles.paddingRight) ?? 0;
  const contentWidth = Math.max(1, rect.width - paddingLeft - paddingRight);
  const prepared = prepareWithSegments(text, cssFontShorthand(styles), pretextOptionsFromStyles(styles));
  const platforms: Platform[] = [];
  const elementX = rect.left - stageRect.left;
  const elementY = rect.top - stageRect.top;

  let lineIndex = 0;
  walkLineRanges(prepared, contentWidth, (line) => {
    const lineY = elementY + lineIndex * lineHeight + lineHeight * 0.58;
    const lineLeft = lineStartX(
      elementX + paddingLeft,
      contentWidth,
      line.width,
      styles.textAlign,
    );

    platforms.push(...textLinePlatforms(prepared, line, lineLeft, lineY));
    lineIndex++;
  });

  if (platforms.length > 0) return platforms;

  const y = elementY + Math.min(rect.height || lineHeight, lineHeight) * 0.58;
  return [
    { x: elementX + rect.width * 0.18, y },
    { x: elementX + rect.width * 0.5, y },
    { x: elementX + rect.width * 0.82, y },
  ];
};

const clearTextRepulsion = (stage: HTMLElement) => {
  stage.querySelectorAll<HTMLElement>('[data-rabbit-word]').forEach((word) => {
    word.style.transform = '';
  });
};

const applyTextRepulsion = (stage: HTMLElement, rabbitFeet: Platform) => {
  const stageRect = stage.getBoundingClientRect();
  const rabbitX = stageRect.left + rabbitFeet.x;
  const rabbitY = stageRect.top + rabbitFeet.y - RABBIT_H * 0.55;
  const radius = 150;
  const maxPush = 58;

  stage.querySelectorAll<HTMLElement>('[data-rabbit-word]').forEach((word) => {
    const rect = word.getBoundingClientRect();
    const wordX = rect.left + rect.width / 2;
    const wordY = rect.top + rect.height / 2;
    const dx = wordX - rabbitX;
    const dy = wordY - rabbitY;
    const dist = Math.hypot(dx, dy);

    if (dist >= radius) {
      word.style.transform = '';
      return;
    }

    const strength = Math.pow(1 - dist / radius, 1.8);
    const safeDist = Math.max(1, dist);
    const pushX = (dx / safeDist) * maxPush * strength;
    const pushY = (dy / safeDist) * maxPush * strength;

    word.style.transform = `translate3d(${pushX.toFixed(2)}px, ${pushY.toFixed(2)}px, 0)`;
  });
};

export default function RabbitPet({ stageRef, targets, onPositionChange }: RabbitPetProps) {
  const rabbitRef = useRef<HTMLDivElement>(null);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const platformsRef = useRef<Platform[]>([]);
  const [facing, setFacing] = useState<1 | -1>(1);
  const [pose, setPose] = useState<'idle' | 'hop' | 'land'>('idle');

  // Mirror platforms into a ref so the animation loop can read the latest
  // values without re-running its useEffect (which would teleport the rabbit
  // back to platform[0] every time the bio text reflows).
  useEffect(() => { platformsRef.current = platforms; }, [platforms]);

  // Apply a translate directly to the rabbit element. We bypass React state
  // here — driving the transform from setState every frame can stutter or, in
  // some StrictMode/HMR situations, fail to propagate, leaving only the
  // CSS-driven ear twitch visible. DOM manipulation always works.
  const applyRabbitTransform = (x: number, y: number) => {
    const el = rabbitRef.current;
    if (!el) return;
    el.style.transform = `translate3d(${x - RABBIT_W / 2}px, ${y - RABBIT_H}px, 0)`;
  };

  // Recompute platforms whenever targets / window size change.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const measure = () => {
      const stageRect = stage.getBoundingClientRect();
      const next: Platform[] = [];

      for (const t of targets) {
        try {
          const el = t.ref.current;
          if (!el) continue;
          const r = el.getBoundingClientRect();
          const targetPlatformCount = next.length;

          if (t.kind === 'element') {
            // Center top of the element, relative to stage.
            next.push({
              x: r.left - stageRect.left + r.width / 2,
              y: r.top - stageRect.top,
              kind: 'element',
            });
            continue;
          }

          next.push(...pretextPlatformsForElement(el, stageRect, t.text)
            .map((p) => ({ ...p, kind: 'text' as const })));

          if (next.length === targetPlatformCount && r.width > 0) {
            const y = r.top - stageRect.top + Math.min(r.height || RABBIT_H, RABBIT_H) * 0.58;
            next.push(
              { x: r.left - stageRect.left + r.width * 0.18, y, kind: 'text' },
              { x: r.left - stageRect.left + r.width * 0.5, y, kind: 'text' },
              { x: r.left - stageRect.left + r.width * 0.82, y, kind: 'text' },
            );
          }
        } catch {
          // Keep the rabbit visible even if browser font measurement fails.
        }
      }

      const route = dedupeRoute(next).length >= 2
        ? dedupeRoute(next)
        : fallbackRoute(stageRect.width || 640, stageRect.height || 480);

      const boundedRoute = route.map((platform) => ({
        x: Math.max(RABBIT_W / 2, Math.min(stageRect.width - RABBIT_W / 2, platform.x)),
        y: Math.max(RABBIT_H, Math.min(stageRect.height - 4, platform.y)),
      }));

      const finalRoute = dedupeRoute(boundedRoute).length >= 2
        ? dedupeRoute(boundedRoute)
        : fallbackRoute(stageRect.width || 640, stageRect.height || 480);

      // Skip the re-render if every platform is within a couple of pixels of
      // its previous value. This is the hot path during bio-text reflow —
      // tiny movement shouldn't churn React state or push the platformsRef.
      const previous = platformsRef.current;
      const isStable = previous.length === finalRoute.length
        && previous.every((p, i) => Math.abs(p.x - finalRoute[i].x) < 1.5
          && Math.abs(p.y - finalRoute[i].y) < 1.5);
      if (isStable) return;

      setPlatforms(finalRoute);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    targets.forEach((t) => t.ref.current && ro.observe(t.ref.current));
    window.addEventListener('resize', measure);

    // Re-measure once fonts settle (display & cursive fonts in this project load late).
    const fontsReady = document.fonts?.ready;
    if (fontsReady && typeof fontsReady.then === 'function') {
      fontsReady.then(measure);
    }

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [stageRef, targets]);

  // Hop between platforms in a continuous loop. Reads platforms from a ref so
  // changes to the platforms array don't restart the loop (and therefore don't
  // teleport the rabbit back to the start each time the text reflows).
useEffect(() => {
  const stage = stageRef.current;
  if (!stage) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let cancelled = false;
  let raf = 0;
  let timeout = 0;

  let index = 0;
  let lastIndex = -1;

  let hopsSinceWander = 0;
  const WANDER_INTERVAL_MIN = 2;
  const WANDER_INTERVAL_MAX = 3;
  let nextWanderAt =
    WANDER_INTERVAL_MIN +
    Math.floor(Math.random() * (WANDER_INTERVAL_MAX - WANDER_INTERVAL_MIN + 1));

  const recent: number[] = [];
  const RECENT_MAX = 24;

  const visitCount = new Map<number, number>();

  const pickNextIndex = (current: Platform[], from: number): number => {
  if (current.length <= 1) return 0;

  const fromPlatform = current[from];

  // 🚫 Hard ban: recently visited + last platform
  const banSize = Math.max(6, Math.floor(current.length * 0.5));
  const banned = new Set(recent.slice(-banSize));
  banned.add(lastIndex);

  const candidates: number[] = [];

  for (let i = 0; i < current.length; i++) {
    if (i === from) continue;
    if (banned.has(i)) continue;

    const p = current[i];
    const dist = Math.hypot(p.x - fromPlatform.x, p.y - fromPlatform.y);

    if (dist < 12) continue;

    candidates.push(i);
  }

  // 🧠 If ALL nodes exhausted → reset memory
  if (candidates.length === 0) {
    recent.length = 0; // 🔥 reset history
    return Math.floor(Math.random() * current.length);
  }

  // 🎯 Pick random (pure, no bias → guarantees diversity)
  return candidates[Math.floor(Math.random() * candidates.length)];
};

  const platformsForHop = (): Platform[] => {
    const ref = platformsRef.current;
    if (ref.length >= 2) return ref;

    const rect = stage.getBoundingClientRect();
    return fallbackRoute(rect.width || 800, rect.height || 500);
  };

  const start = () => {
    const initial = platformsForHop();
    index = Math.floor(Math.random() * initial.length);

    const startPlatform = initial[index];
    applyRabbitTransform(startPlatform.x, startPlatform.y);
    onPositionChange?.(startPlatform);
    applyTextRepulsion(stage, startPlatform);

    timeout = window.setTimeout(hop, 350);
  };

  const hop = () => {
    if (cancelled) return;

    const current = platformsForHop();
    if (index >= current.length) index = 0;

    const from = current[index];
    const nextIndex = pickNextIndex(current, index);
    const to = current[nextIndex];

    if (!from || !to) return;

    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 10) {
      index = nextIndex;
      timeout = window.setTimeout(hop, 120);
      return;
    }

    setFacing(dx >= 0 ? 1 : -1);
    setPose("hop");

    const arc = Math.max(12, Math.min(44, 14 + dist * 0.2));
    const duration = Math.max(520, Math.min(960, 460 + dist * 2.4));

    const startTime = performance.now();

    const tick = (now: number) => {
      if (cancelled) return;

      const t = Math.min(1, (now - startTime) / duration);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

      const x = from.x + dx * eased;
      const y = from.y + dy * eased - Math.sin(Math.PI * eased) * arc;

      applyRabbitTransform(x, y);
      applyTextRepulsion(stage, { x, y });

      if (t >= 0.7) setPose("land");

      if (t < 1) {
        raf = requestAnimationFrame(tick);
        return;
      }

      // ✅ landing
      index = nextIndex;
      lastIndex = from === undefined ? -1 : current.indexOf(from);

      applyRabbitTransform(to.x, to.y);
      applyTextRepulsion(stage, to);
      setPose("idle");

      onPositionChange?.(to);

      // 📊 track visits
      visitCount.set(nextIndex, (visitCount.get(nextIndex) ?? 0) + 1);

      // 🧠 memory
      recent.push(nextIndex);
      if (recent.length > RECENT_MAX) recent.shift();

      // 🌍 wander logic
      if (hopsSinceWander >= nextWanderAt) {
        hopsSinceWander = 0;
        nextWanderAt =
          WANDER_INTERVAL_MIN +
          Math.floor(Math.random() * (WANDER_INTERVAL_MAX - WANDER_INTERVAL_MIN + 1));
      } else {
        hopsSinceWander++;
      }

      const rest = dist < 80
        ? 600 + Math.random() * 400
        : 900 + Math.random() * 700;

      timeout = window.setTimeout(hop, rest);
    };

    raf = requestAnimationFrame(tick);
  };

  start();

  return () => {
    cancelled = true;
    cancelAnimationFrame(raf);
    window.clearTimeout(timeout);
    clearTextRepulsion(stage);
  };
}, [onPositionChange, stageRef]);

  // Set the very first transform once the ref is mounted so the rabbit isn't
  // visually stuck at (0,0) before the animation effect's first frame.
  // Critically: we DO NOT set `transform` in the JSX style prop. If we did,
  // every React re-render (pose/facing changes) would overwrite the
  // DOM-driven animation transform and snap the rabbit back.
  useLayoutEffect(() => {
    const el = rabbitRef.current;
    if (!el) return;
    const seed = platforms[0] ?? { x: RABBIT_W, y: RABBIT_H };
    el.style.transform = `translate3d(${seed.x - RABBIT_W / 2}px, ${seed.y - RABBIT_H}px, 0)`;
    // Intentionally only run on mount; subsequent transforms are owned by the
    // animation loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={rabbitRef}
      className={`rabbit rabbit--${pose}`}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: RABBIT_W,
        height: RABBIT_H,
        transformOrigin: 'center bottom',
        pointerEvents: 'none',
        zIndex: 80,
        willChange: 'transform',
      }}
      aria-hidden="true"
    >
      <svg
        width={RABBIT_W}
        height={RABBIT_H}
        viewBox="0 0 60 50"
        className="rabbit-svg"
        style={{ transform: `scaleX(${facing})` }}
      >
        {/* Tail — fluffy puff */}
        <circle className="rabbit-tail" cx="9" cy="32" r="4" fill="#f5f5f5" />

        {/* Back legs (springy) */}
        <ellipse className="rabbit-leg rabbit-leg-back" cx="18" cy="40" rx="6" ry="3.5" fill="currentColor" />

        {/* Body */}
        <ellipse className="rabbit-body" cx="28" cy="32" rx="14" ry="9" fill="currentColor" />

        {/* Front legs */}
        <ellipse className="rabbit-leg rabbit-leg-front" cx="38" cy="42" rx="3" ry="4.5" fill="currentColor" />
        <ellipse className="rabbit-leg rabbit-leg-front2" cx="33" cy="42" rx="3" ry="4.5" fill="currentColor" />

        {/* Belly */}
        <ellipse cx="32" cy="36" rx="6" ry="3.5" fill="rgba(255,255,255,0.3)" />

        {/* Head */}
        <g className="rabbit-head">
          <circle cx="44" cy="26" r="9" fill="currentColor" />

          {/* Ears */}
          <ellipse className="rabbit-ear rabbit-ear-back" cx="42" cy="12" rx="2.5" ry="9" fill="currentColor" />
          <ellipse className="rabbit-ear rabbit-ear-front" cx="48" cy="12" rx="2.5" ry="9" fill="currentColor" />
          <ellipse cx="42" cy="13" rx="1" ry="6" fill="rgba(255,180,200,0.6)" />
          <ellipse cx="48" cy="13" rx="1" ry="6" fill="rgba(255,180,200,0.6)" />

          {/* Eye */}
          <circle cx="48" cy="25" r="1.3" fill="#0a0a0a" />

          {/* Nose */}
          <circle cx="52.5" cy="28" r="1" fill="#ff6b9d" />

          {/* Whiskers */}
          <line x1="50" y1="29" x2="56" y2="28" stroke="rgba(255,255,255,0.5)" strokeWidth="0.4" />
          <line x1="50" y1="30" x2="56" y2="30.5" stroke="rgba(255,255,255,0.5)" strokeWidth="0.4" />
        </g>
      </svg>
    </div>
  );
}
