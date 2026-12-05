import { MAX_DEPTH } from '../game/tiers';

function mix(from: number[], to: number[], t: number): string {
  const channel = (index: number) => Math.round(from[index] + (to[index] - from[index]) * t);
  return `rgb(${channel(0)} ${channel(1)} ${channel(2)})`;
}

export function seaTint(depth: number): number {
  return Math.min(1, Math.max(0, depth / MAX_DEPTH));
}

export function Sea({ depth }: { depth: number }) {
  const t = seaTint(depth);
  const top = mix([132, 214, 236], [3, 14, 32], t);
  const bottom = mix([12, 104, 158], [1, 6, 16], t);
  return (
    <div
      className="sea"
      style={{ background: `linear-gradient(180deg, ${top} 0%, ${bottom} 70%)` }}
      aria-hidden="true"
    >
      <div className="rays" style={{ opacity: 0.55 * (1 - t) }} />
      <div className="bubbles" style={{ opacity: 1 - t * 0.92 }}>
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="krill" style={{ top: `${8 + t * 72}%` }}>
        <svg viewBox="0 0 140 70" width="112" height="56">
          <g fill="#ff7a59">
            <ellipse cx="34" cy="40" rx="14" ry="11" />
            <ellipse cx="52" cy="36" rx="16" ry="13" />
            <ellipse cx="72" cy="32" rx="18" ry="14" />
            <path d="M78 16c18-4 34 6 36 18 1 14-14 20-28 18-8-1-12-8-12-16 0-8 2-16 4-20z" />
            <path d="M22 38 6 28c2 6 2 8 0 14l8 10c2-6 6-8 8-14z" />
          </g>
          <circle cx="104" cy="30" r="4.2" fill="#1a2433" />
          <circle cx="105.4" cy="28.6" r="1.4" fill="#fff" />
          <path d="M112 18c8-10 16-14 22-16M114 24c8-4 14-8 18-12" stroke="#ff7a59" strokeWidth="3" fill="none" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}
