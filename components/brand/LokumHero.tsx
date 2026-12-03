// ============================================================
// Team page (CC Delight) hero art: two hand-drawn pieces of lokum
// (Turkish delight), the same drawing as the delegate app's team
// masthead, on a faint pattern of lokum cubes.
//
// Motion (only when the device allows it, see globals.css "Lokum hero"):
//  - the cube pattern drifts slowly, one tile per loop;
//  - the two pieces float and tilt, out of step with each other;
//  - powdered sugar drifts down and twinkles;
//  - scrolling past turns the pair a little ([data-spin]).
// Pure inline SVG + CSS: no images, no JS of its own.
// ============================================================

// Falling sugar: x (% of hero width), size (px), delay and duration (s).
const SUGAR: [number, number, number, number][] = [
  [52, 3, 0, 9], [58, 2, 2.4, 11], [63, 4, 5.1, 10], [67, 2, 1.2, 12],
  [71, 3, 6.6, 9.5], [75, 2, 3.3, 11.5], [79, 3, 0.8, 10.5], [83, 2, 4.4, 12.5],
  [87, 4, 7.2, 9], [91, 2, 2, 11], [95, 3, 5.8, 10], [61, 2, 8.4, 13],
  [73, 2, 9.6, 12], [85, 3, 10.2, 11],
];

export function LokumHero() {
  return (
    <div aria-hidden="true" className="lk-hero pointer-events-none absolute inset-0 overflow-hidden">
      <div className="lk-pattern" />
      <div className="lk-sugar-fall">
        {SUGAR.map(([x, s, d, t], i) => (
          <span key={i} style={{ left: `${x}%`, width: s, height: s, animationDelay: `-${d}s`, animationDuration: `${t}s` }} />
        ))}
      </div>
      <div className="lk-stage">
        <div data-spin className="lk-spin">
          <svg viewBox="0 0 160 132" className="lk-art" overflow="visible">
            <path className="lk-shadow" d="M30 112c26 8 70 9 104-2" />
            <g className="lk-float lk-float-back">
              <g transform="rotate(-9 104 66)" className="lk-back">
                <path className="lk-face lk-top" d="M78 48c10-6 20-11 31-16 11 3 21 7 32 12-10 6-20 11-31 17-11-4-22-8-32-13z" />
                <path className="lk-face lk-side" d="M78 48c0 10 0 19 1 28 10 5 21 9 31 13 0-9 0-18 0-28-11-4-22-8-32-13z" />
                <path className="lk-face lk-side2" d="M110 61c0 10 0 19 0 28 10-6 21-12 31-18 0-9 0-18 0-27-10 6-21 11-31 17z" />
                <g className="lk-dust">
                  <circle cx="92" cy="47" r="1.3" /><circle cx="104" cy="40" r="1" /><circle cx="117" cy="44" r="1.4" />
                  <circle cx="110" cy="52" r="1" /><circle cx="126" cy="46" r="1.1" /><circle cx="88" cy="62" r="1" />
                  <circle cx="97" cy="74" r="1.2" /><circle cx="124" cy="70" r="1" /><circle cx="133" cy="60" r="1.2" />
                </g>
              </g>
            </g>
            <g className="lk-float lk-float-front">
              <g transform="rotate(7 60 78)" className="lk-front">
                <path className="lk-face lk-top" d="M22 62c13-7 26-14 40-20 14 4 27 9 41 15-13 7-26 14-40 21-14-5-28-10-41-16z" />
                <path className="lk-face lk-side" d="M22 62c-1 12 0 24 1 36 13 6 26 12 40 17 0-12 0-25 0-37-14-5-28-10-41-16z" />
                <path className="lk-face lk-side2" d="M63 78c0 12 0 25 0 37 13-8 27-15 40-23 0-12 0-24-1-35-13 7-26 14-39 21z" />
                <path className="lk-pen" d="M24 64c12-6 25-13 38-19M64 76c12-6 25-13 37-19M25 80c0 6 0 12 1 17M100 74c0 6 0 11 1 16" />
                <g className="lk-nuts">
                  <path d="M71 89c2-2 5-2 6 0-1 2-4 3-6 0zM89 83c2-1 4-1 5 1-1 2-4 2-5-1zM78 104c2-2 4-1 5 1-2 1-4 1-5-1zM93 96c1-2 4-2 5 0-1 2-4 2-5 0zM40 84c2-1 4-1 5 1-2 1-4 1-5-1zM50 97c2-2 4-1 5 1-2 1-4 1-5-1z" />
                </g>
                <g className="lk-dust">
                  <circle cx="40" cy="61" r="1.5" /><circle cx="52" cy="55" r="1.1" /><circle cx="61" cy="62" r="1.7" />
                  <circle cx="72" cy="56" r="1.1" /><circle cx="48" cy="67" r="1.2" /><circle cx="80" cy="62" r="1.4" />
                  <circle cx="64" cy="49" r="1" /><circle cx="88" cy="58" r="1.2" /><circle cx="56" cy="70" r="0.9" />
                  <circle cx="33" cy="76" r="1" /><circle cx="45" cy="92" r="0.9" /><circle cx="36" cy="102" r="1.1" />
                  <circle cx="84" cy="93" r="0.9" /><circle cx="70" cy="110" r="1" />
                </g>
              </g>
            </g>
            <g className="lk-twinkle">
              <circle cx="128" cy="20" r="1.4" /><circle cx="138" cy="11" r="1" /><circle cx="146" cy="24" r="1.2" />
              <circle cx="18" cy="44" r="1.1" /><circle cx="10" cy="60" r="0.9" /><circle cx="150" cy="40" r="0.8" />
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}
