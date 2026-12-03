import Image from "next/image";
import { SpinMedallion } from "./SpinMedallion";

// ============================================================
// Home hero art: an İznik tile medallion on a Seljuk star lattice.
// No photo. Everything is inline SVG in the brand colours, so it is
// sharp on any screen and costs a few KB.
//
// Motion (only when the device allows it, see globals.css "Tile hero"):
//  - the star lattice drifts slowly, one tile per loop;
//  - the eight-point star draws itself in, then the tulips open;
//  - the outer bead ring and the tulip ring turn slowly in opposite
//    directions (whole layers turn, so the GPU does the work);
//  - scrolling past turns the medallion a little more ([data-spin]);
//  - hold it to stop it, drag to spin it (SpinMedallion.tsx).
// ============================================================

const CREAM = "#F7E5D0";
const RED = "#B01C1C";
const DEEP = "#720000";

const r2 = (n: number) => Math.round(n * 100) / 100;
const polar = (r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [r2(r * Math.cos(a)), r2(r * Math.sin(a))] as const;
};

// One Ottoman tulip, drawn pointing up with its base at 0,0:
// three long pointed petals, a stem and two curved saz leaves.
function Tulip({ i }: { i: number }) {
  return (
    <g className="th-bloom" style={{ ["--i" as string]: i }}>
      {/* leaves */}
      <path d="M0 30C-10 22-30 14-40 -6C-26 0-12 8 0 20Z" fill={CREAM} />
      <path d="M0 30C10 22 30 14 40 -6C26 0 12 8 0 20Z" fill={CREAM} />
      <path d="M0 34V-2" stroke={CREAM} strokeWidth="3" strokeLinecap="round" />
      {/* side petals */}
      <path d="M0 0C-17-4-22-24-17-58C-11-40-5-30 0-24Z" fill={RED} stroke={CREAM} strokeWidth="2" strokeLinejoin="round" />
      <path d="M0 0C17-4 22-24 17-58C11-40 5-30 0-24Z" fill={RED} stroke={CREAM} strokeWidth="2" strokeLinejoin="round" />
      {/* middle petal */}
      <path d="M0 2C-9 0-11-22 0-66C11-22 9 0 0 2Z" fill={DEEP} stroke={CREAM} strokeWidth="2" strokeLinejoin="round" />
      <circle cx="0" cy="-14" r="2.4" fill={CREAM} />
    </g>
  );
}

// A small bud with a cream drop, set on the star's points.
function Bud({ i }: { i: number }) {
  return (
    <g className="th-bloom" style={{ ["--i" as string]: i }}>
      <path d="M0 8C-8 4-9-10 0-24C9-10 8 4 0 8Z" fill={RED} stroke={CREAM} strokeWidth="1.8" />
      <circle cx="0" cy="-34" r="3.2" fill={CREAM} />
    </g>
  );
}

// Eight-point star: two squares, one turned 45°.
const starPoints = (R: number) => {
  const pts: string[] = [];
  const r = R * 0.765;
  for (let k = 0; k < 16; k++) {
    const [x, y] = polar(k % 2 === 0 ? R : r, k * 22.5);
    pts.push(`${x},${y}`);
  }
  return pts.join(" ");
};

export function TileHero() {
  const beads = Array.from({ length: 72 }, (_, k) => polar(286, k * 5));
  const arches = Array.from({ length: 24 }, (_, k) => {
    const [x1, y1] = polar(232, k * 15);
    const [x2, y2] = polar(232, (k + 1) * 15);
    return `M${x1} ${y1}A30 30 0 0 1 ${x2} ${y2}`;
  });

  return (
    <div aria-hidden="true" className="th absolute inset-0 overflow-hidden">
      {/* Seljuk star lattice */}
      <div className="th-lattice" />

      {/* The medallion */}
      <SpinMedallion>
        <div data-spin className="absolute inset-0">
          <div className="th-grab">
          {/* outer: double rim, bead band and a ring of arches */}
          <svg viewBox="-300 -300 600 600" className="th-ring th-ring-out">
            <circle r="296" fill="none" stroke={CREAM} strokeWidth="2" />
            <circle r="276" fill="none" stroke={CREAM} strokeWidth="1" opacity="0.6" />
            {beads.map(([x, y], k) => (
              <circle key={k} cx={x} cy={y} r={k % 3 === 0 ? 3.4 : 1.8} fill={k % 3 === 0 ? RED : CREAM} />
            ))}
            <circle r="232" fill="none" stroke={CREAM} strokeWidth="1.5" />
            {arches.map((d, k) => (
              <path key={k} d={d} fill="none" stroke={CREAM} strokeWidth="1.5" />
            ))}
          </svg>

          {/* inner: the star, eight tulips between its points, buds on its points */}
          <svg viewBox="-300 -300 600 600" className="th-ring th-ring-in">
            <circle r="216" fill={DEEP} opacity="0.35" />
            <polygon points={starPoints(150)} fill="#0C0C0C" stroke={CREAM} strokeWidth="2.5" strokeLinejoin="round" pathLength={1} className="th-draw" />
            <polygon points={starPoints(132)} fill="none" stroke={RED} strokeWidth="1.5" strokeLinejoin="round" pathLength={1} className="th-draw th-draw-2" />
            {Array.from({ length: 8 }, (_, k) => {
              const [x, y] = polar(146, k * 45 + 22.5);
              return (
                <g key={`t${k}`} transform={`translate(${x} ${y}) rotate(${k * 45 + 22.5}) scale(0.95)`}>
                  <Tulip i={k} />
                </g>
              );
            })}
            {Array.from({ length: 8 }, (_, k) => {
              const [x, y] = polar(178, k * 45);
              return (
                <g key={`b${k}`} transform={`translate(${x} ${y}) rotate(${k * 45})`}>
                  <Bud i={k + 4} />
                </g>
              );
            })}
          </svg>
          </div>
        </div>

        {/* centre: the tulip X from the logo, standing still */}
        <div className="th-core">
          <Image src="/images/euroxpro-mark.png" alt="" width={480} height={427} preload className="w-[64%] h-auto" />
        </div>
      </SpinMedallion>
    </div>
  );
}
