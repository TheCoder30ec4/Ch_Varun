import { useEffect, useState } from 'react';

type CatBehavior =
  | 'walk-in'
  | 'crouch'
  | 'jump-up'
  | 'walk-on-text'
  | 'sit'
  | 'sleep'
  | 'wake'
  | 'yawn'
  | 'stretch'
  | 'jump-down'
  | 'walk-out';

interface BehaviorStep {
  state: CatBehavior;
  duration: number;
  x?: number; // horizontal position in %
  y?: number; // vertical offset in px (negative = up)
  flip?: boolean; // face right (false) or left (true)
}

/* The full life cycle the cat plays through, then loops. */
const SEQUENCE: BehaviorStep[] = [
  { state: 'walk-in',      duration: 3000, x: 25,  y: 0,    flip: false }, // walks in from left
  { state: 'crouch',       duration: 500,  x: 25,  y: 0,    flip: false }, // crouches before jump
  { state: 'jump-up',      duration: 600,  x: 30,  y: -64,  flip: false }, // jumps onto text
  { state: 'walk-on-text', duration: 2500, x: 65,  y: -64,  flip: false }, // walks across the text
  { state: 'sit',          duration: 1500, x: 65,  y: -64,  flip: false }, // sits down
  { state: 'sleep',        duration: 4500, x: 65,  y: -64,  flip: false }, // curls up + Z's
  { state: 'wake',         duration: 600,  x: 65,  y: -64,  flip: false }, // wakes
  { state: 'yawn',         duration: 1400, x: 65,  y: -64,  flip: false }, // big yawn
  { state: 'stretch',      duration: 1200, x: 65,  y: -64,  flip: false }, // stretches
  { state: 'crouch',       duration: 400,  x: 65,  y: -64,  flip: true  }, // crouch before jumping down
  { state: 'jump-down',    duration: 600,  x: 70,  y: 0,    flip: true  }, // jumps off text
  { state: 'walk-out',     duration: 3000, x: 100, y: 0,    flip: true  }, // walks off right side
];

export default function CatPet() {
  const [stepIdx, setStepIdx] = useState(0);
  const step = SEQUENCE[stepIdx];

  // Cycle through the sequence, looping forever.
  useEffect(() => {
    const t = setTimeout(() => {
      setStepIdx((i) => (i + 1) % SEQUENCE.length);
    }, step.duration);
    return () => clearTimeout(t);
  }, [stepIdx, step.duration]);

  return (
    <div className="cat-stage" aria-hidden="true">
      <div
        className={`cat cat--${step.state}`}
        style={{
          left: `${step.x}%`,
          transform: `translate(-50%, ${step.y ?? 0}px) scaleX(${step.flip ? -1 : 1})`,
          transition: `left ${step.duration}ms linear, transform ${step.duration}ms ${
            step.state === 'jump-up' || step.state === 'jump-down'
              ? 'cubic-bezier(.4,-0.4,.6,1.4)'
              : 'ease-in-out'
          }`,
        }}
      >
        {/* Z's that appear while sleeping */}
        <div className="cat-zzz" aria-hidden="true">
          <span>z</span>
          <span>z</span>
          <span>Z</span>
        </div>

        <svg width="64" height="48" viewBox="0 0 80 60" className="cat-svg">
          {/* Tail — wags during walk, curls when sleeping */}
          <path
            className="cat-tail"
            d="M 58 36 Q 72 28 66 14"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
          />

          {/* Body */}
          <ellipse className="cat-body" cx="36" cy="38" rx="22" ry="11" fill="currentColor" />

          {/* Legs — animated to alternate during walk */}
          <rect className="cat-leg cat-leg-bl" x="22" y="44" width="4" height="11" rx="2" fill="currentColor" />
          <rect className="cat-leg cat-leg-fl" x="30" y="44" width="4" height="11" rx="2" fill="currentColor" />
          <rect className="cat-leg cat-leg-fr" x="42" y="44" width="4" height="11" rx="2" fill="currentColor" />
          <rect className="cat-leg cat-leg-br" x="50" y="44" width="4" height="11" rx="2" fill="currentColor" />

          {/* Head */}
          <g className="cat-head">
            <circle cx="16" cy="28" r="12" fill="currentColor" />
            {/* Ears */}
            <polygon points="7,18 9,8 16,16" fill="currentColor" />
            <polygon points="16,16 23,8 25,18" fill="currentColor" />
            {/* Inner ears */}
            <polygon points="9,16 10,11 14,15" fill="rgba(0,0,0,0.4)" />
            <polygon points="18,15 22,11 23,16" fill="rgba(0,0,0,0.4)" />

            {/* Eyes — closed line for sleep, dots otherwise */}
            <g className="cat-eyes">
              <circle className="cat-eye" cx="11" cy="27" r="1.4" fill="#0a0a0a" />
              <circle className="cat-eye" cx="20" cy="27" r="1.4" fill="#0a0a0a" />
              <line className="cat-eye-closed" x1="9" y1="27" x2="13" y2="27" stroke="#0a0a0a" strokeWidth="1.5" strokeLinecap="round" />
              <line className="cat-eye-closed" x1="18" y1="27" x2="22" y2="27" stroke="#0a0a0a" strokeWidth="1.5" strokeLinecap="round" />
            </g>

            {/* Mouth — opens wide for yawn */}
            <ellipse className="cat-mouth" cx="15.5" cy="32" rx="2" ry="1.2" fill="#0a0a0a" />

            {/* Whiskers */}
            <line x1="4" y1="29" x2="9" y2="30" stroke="currentColor" strokeWidth="0.5" opacity="0.6" />
            <line x1="4" y1="32" x2="9" y2="32" stroke="currentColor" strokeWidth="0.5" opacity="0.6" />
            <line x1="22" y1="30" x2="27" y2="29" stroke="currentColor" strokeWidth="0.5" opacity="0.6" />
            <line x1="22" y1="32" x2="27" y2="32" stroke="currentColor" strokeWidth="0.5" opacity="0.6" />
          </g>
        </svg>
      </div>
    </div>
  );
}
