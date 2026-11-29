// Decorative layer of floating "phumdi" rings — the circular floating islands
// of Loktak Lake — seen at a low angle across the water. Each ring bobs gently
// and sends out a slow ripple. Pure CSS animation (transform/opacity only);
// it stops entirely under prefers-reduced-motion (see index.css).

const HERO_RINGS = [
  { cx: 160, cy: 610, r: 120, delay: 0, dur: 9 },
  { cx: 1040, cy: 660, r: 150, delay: 1.5, dur: 11 },
  { cx: 880, cy: 520, r: 70, delay: 3, dur: 8, desktop: true },
  { cx: 330, cy: 470, r: 54, delay: 2.2, dur: 10, desktop: true },
  { cx: 620, cy: 720, r: 96, delay: 4, dur: 12 },
  { cx: 1150, cy: 430, r: 46, delay: 0.8, dur: 9, desktop: true },
];

const SUBTLE_RINGS = [
  { cx: 150, cy: 330, r: 120, delay: 0, dur: 12 },
  { cx: 1060, cy: 470, r: 150, delay: 2, dur: 14 },
  { cx: 900, cy: 290, r: 60, delay: 4, dur: 10, desktop: true },
  { cx: 330, cy: 520, r: 76, delay: 1, dur: 11, desktop: true },
];

export default function PhumdiRings({ variant = 'hero', className = '' }) {
  const rings = variant === 'hero' ? HERO_RINGS : SUBTLE_RINGS;
  const stroke = variant === 'hero' ? 'rgba(251, 247, 240, 0.35)' : 'rgba(255, 255, 255, 0.28)';

  return (
    <svg
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      viewBox="0 0 1200 800"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      {rings.map((ring) => {
        const ry = ring.r * 0.38; // flattened: rings lying on the water
        const timing = { animationDelay: `${ring.delay}s`, animationDuration: `${ring.dur}s` };
        return (
          <g key={`${ring.cx}-${ring.cy}`} className={ring.desktop ? 'max-md:hidden' : undefined}>
            <ellipse
              className="phumdi-ripple"
              style={{ animationDelay: `${ring.delay}s`, animationDuration: `${ring.dur * 0.7}s` }}
              cx={ring.cx}
              cy={ring.cy}
              rx={ring.r}
              ry={ry}
              fill="none"
              stroke={stroke}
              strokeWidth="1.5"
            />
            <g className="phumdi-float" style={timing}>
              <ellipse cx={ring.cx} cy={ring.cy} rx={ring.r} ry={ry} fill="none" stroke={stroke} strokeWidth="2.5" />
              <ellipse cx={ring.cx} cy={ring.cy} rx={ring.r * 0.72} ry={ry * 0.72} fill="none" stroke={stroke} strokeWidth="1" strokeDasharray="3 7" />
            </g>
          </g>
        );
      })}
    </svg>
  );
}
