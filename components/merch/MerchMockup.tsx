import { useId } from "react";

// ============================================================
// Drawn product previews for the merch page. Plain SVG in the
// brand colours with the tulip X from the brand kit, so there are
// no stock photos to license and every colour option shows the
// real colour. Shapes are simple on purpose: they are previews,
// not the final print files.
// ============================================================

export type MockupKind = "hoodie" | "tee" | "tote" | "notebook" | "pins" | "stickers" | "keychain" | "cap";

const INK = "#0C0C0C";
const BORDEAUX = "#720000";
const CREAM = "#F7E5D0";
const PAPER = "#FBFAF4";

// Light garments get the dark-ink mark, dark ones the cream mark.
function isLight(hex: string) {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
}

function Mark({ x, y, w, light, opacity = 1 }: { x: number; y: number; w: number; light: boolean; opacity?: number }) {
  return (
    <image
      href={light ? "/images/merch/mark-ink.webp" : "/images/merch/mark-cream.webp"}
      x={x}
      y={y}
      width={w}
      height={w * 0.887}
      opacity={opacity}
      preserveAspectRatio="xMidYMid meet"
    />
  );
}

/** Shared soft light and shadow laid over a garment's flat colour. */
function Shade({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-l`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
        <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.28" />
      </linearGradient>
      <radialGradient id={`${id}-floor`} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#000" stopOpacity="0.28" />
        <stop offset="1" stopColor="#000" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

function Floor({ id, cx = 200, cy = 272, rx = 120 }: { id: string; cx?: number; cy?: number; rx?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={10} fill={`url(#${id}-floor)`} />;
}

export function MerchMockup({
  kind,
  color = INK,
  className,
  label,
}: {
  kind: MockupKind;
  color?: string;
  className?: string;
  label: string;
}) {
  const id = useId().replace(/:/g, "");
  const light = isLight(color);
  const edge = light ? "rgba(12,12,12,0.28)" : "rgba(0,0,0,0.45)";
  const seam = light ? "rgba(12,12,12,0.16)" : "rgba(255,255,255,0.12)";

  return (
    <svg viewBox="0 0 400 300" role="img" aria-label={label} className={className} xmlns="http://www.w3.org/2000/svg">
      <Shade id={id} />
      {kind === "hoodie" && (
        <g>
          <Floor id={id} rx={130} />
          <path
            d="M146 58 C160 40 240 40 254 58 L310 84 C326 92 334 104 338 120 L350 214 C351 222 346 226 339 227 L318 229 C311 229 307 225 306 218 L300 150 L298 262 C298 268 293 272 287 272 L113 272 C107 272 102 268 102 262 L100 150 L94 218 C93 225 89 229 82 229 L61 227 C54 226 49 222 50 214 L62 120 C66 104 74 92 90 84 Z"
            fill={color}
            stroke={edge}
            strokeWidth="1.5"
          />
          <path d="M146 58 C150 92 178 108 200 108 C222 108 250 92 254 58 C240 46 160 46 146 58 Z" fill={color} stroke={edge} strokeWidth="1.5" />
          <path d="M160 62 C168 86 184 96 200 96 C216 96 232 86 240 62" fill="none" stroke={edge} strokeWidth="1.5" />
          <path d="M190 104 L189 128 M210 104 L211 128" stroke={light ? "#8b7d70" : CREAM} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M138 206 L262 206 L272 252 L128 252 Z" fill="none" stroke={seam} strokeWidth="2" />
          <path d="M102 254 L298 254" stroke={seam} strokeWidth="2" />
          <Mark x={172} y={140} w={56} light={light} />
          <path
            d="M146 58 C160 40 240 40 254 58 L310 84 C326 92 334 104 338 120 L350 214 C351 222 346 226 339 227 L318 229 C311 229 307 225 306 218 L300 150 L298 262 C298 268 293 272 287 272 L113 272 C107 272 102 268 102 262 L100 150 L94 218 C93 225 89 229 82 229 L61 227 C54 226 49 222 50 214 L62 120 C66 104 74 92 90 84 Z"
            fill={`url(#${id}-l)`}
          />
        </g>
      )}

      {kind === "tee" && (
        <g>
          <Floor id={id} rx={120} />
          <path
            d="M160 46 C172 58 228 58 240 46 L300 68 L346 118 L310 148 L292 130 L292 262 C292 268 287 272 281 272 L119 272 C113 272 108 268 108 262 L108 130 L90 148 L54 118 L100 68 Z"
            fill={color}
            stroke={edge}
            strokeWidth="1.5"
          />
          <path d="M160 46 C172 70 228 70 240 46" fill="none" stroke={edge} strokeWidth="1.5" />
          <path d="M164 48 C176 64 224 64 236 48" fill="none" stroke={seam} strokeWidth="3" />
          <path d="M108 130 L100 74 M292 130 L300 74" stroke={seam} strokeWidth="1.5" />
          <Mark x={166} y={96} w={68} light={light} />
          <text x="200" y="182" textAnchor="middle" fontFamily="Georgia, serif" fontSize="13" letterSpacing="1" fill={light ? INK : CREAM} opacity="0.85">
            ANTALYA · 2027
          </text>
          <path
            d="M160 46 C172 58 228 58 240 46 L300 68 L346 118 L310 148 L292 130 L292 262 C292 268 287 272 281 272 L119 272 C113 272 108 268 108 262 L108 130 L90 148 L54 118 L100 68 Z"
            fill={`url(#${id}-l)`}
          />
        </g>
      )}

      {kind === "tote" && (
        <g>
          <Floor id={id} rx={110} />
          <path d="M156 106 C156 40 244 40 244 106" fill="none" stroke={light ? "#b79f84" : "#2c2626"} strokeWidth="12" strokeLinecap="round" />
          <path d="M120 100 L280 100 L292 264 C292 268 289 272 285 272 L115 272 C111 272 108 268 108 264 Z" fill={color} stroke={edge} strokeWidth="1.5" />
          <path d="M120 112 L280 112" stroke={seam} strokeWidth="2" strokeDasharray="4 5" />
          <Mark x={160} y={138} w={80} light={light} />
          <text x="200" y="240" textAnchor="middle" fontFamily="Georgia, serif" fontSize="15" fill={light ? BORDEAUX : CREAM}>
            euroxpro&apos;27
          </text>
          <path d="M120 100 L280 100 L292 264 C292 268 289 272 285 272 L115 272 C111 272 108 268 108 264 Z" fill={`url(#${id}-l)`} />
        </g>
      )}

      {kind === "notebook" && (
        <g>
          <Floor id={id} rx={110} cy={268} />
          <g transform="rotate(-6 200 160)">
            <rect x="122" y="52" width="164" height="212" rx="8" fill={PAPER} stroke={edge} />
            <rect x="116" y="48" width="164" height="212" rx="8" fill={color} stroke={edge} strokeWidth="1.5" />
            <rect x="116" y="48" width="16" height="212" rx="6" fill="#000" opacity="0.18" />
            <rect x="252" y="48" width="8" height="212" fill={BORDEAUX} />
            <Mark x={162} y={104} w={84} light={light} opacity={0.9} />
            <text x="204" y="214" textAnchor="middle" fontFamily="Georgia, serif" fontSize="12" letterSpacing="1.5" fill={CREAM} opacity="0.8">
              DELEGATE NOTES
            </text>
            <rect x="116" y="48" width="164" height="212" rx="8" fill={`url(#${id}-l)`} />
          </g>
        </g>
      )}

      {kind === "pins" && (
        <g>
          <rect x="70" y="58" width="260" height="190" rx="14" fill={PAPER} stroke="rgba(12,12,12,0.2)" />
          <text x="200" y="88" textAnchor="middle" fontFamily="Georgia, serif" fontSize="13" fill={BORDEAUX}>
            Antalya pin set
          </text>
          {/* Pin 1: the tulip X */}
          <circle cx="126" cy="160" r="40" fill={BORDEAUX} stroke="#c9a227" strokeWidth="4" />
          <Mark x={98} y={136} w={56} light={false} />
          {/* Pin 2: a tulip */}
          <circle cx="200" cy="160" r="40" fill={PAPER} stroke="#c9a227" strokeWidth="4" />
          <path d="M200 182 L200 150" stroke="#2f5d3a" strokeWidth="4" strokeLinecap="round" />
          <path d="M200 176 C188 172 182 164 182 156" fill="none" stroke="#2f5d3a" strokeWidth="4" strokeLinecap="round" />
          <path d="M186 134 C186 152 192 156 200 156 C208 156 214 152 214 134 L207 142 L200 128 L193 142 Z" fill={BORDEAUX} />
          {/* Pin 3: sun over the sea */}
          <circle cx="274" cy="160" r="40" fill="#1f4d6b" stroke="#c9a227" strokeWidth="4" />
          <circle cx="274" cy="156" r="14" fill="#e8b04a" />
          <path d="M240 166 L308 166 L304 180 C290 196 258 196 244 180 Z" fill="#2e86c1" />
          <path d="M248 174 C256 170 262 178 270 174 C278 170 284 178 292 174" fill="none" stroke={PAPER} strokeWidth="2" opacity="0.8" />
          <text x="200" y="230" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="11" fill={INK} opacity="0.6">
            3 enamel pins · gold edge
          </text>
        </g>
      )}

      {kind === "stickers" && (
        <g>
          <g transform="rotate(-8 130 120)">
            <rect x="72" y="70" width="120" height="96" rx="16" fill={BORDEAUX} stroke={PAPER} strokeWidth="5" />
            <Mark x={102} y={88} w={60} light={false} />
          </g>
          <g transform="rotate(7 276 112)">
            <circle cx="276" cy="112" r="50" fill={CREAM} stroke={PAPER} strokeWidth="5" />
            <text x="276" y="108" textAnchor="middle" fontFamily="Georgia, serif" fontSize="22" fill={BORDEAUX}>
              Antalya
            </text>
            <text x="276" y="130" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="11" fill={INK}>
              31.03 – 04.04
            </text>
          </g>
          <g transform="rotate(-4 150 220)">
            <rect x="90" y="190" width="130" height="58" rx="29" fill={INK} stroke={PAPER} strokeWidth="5" />
            <text x="155" y="227" textAnchor="middle" fontFamily="Georgia, serif" fontSize="22" fill={CREAM}>
              &apos;27
            </text>
          </g>
          <g transform="rotate(10 286 220)">
            <path d="M254 196 L318 196 L330 244 L242 244 Z" fill="#1f4d6b" stroke={PAPER} strokeWidth="5" strokeLinejoin="round" />
            <circle cx="286" cy="218" r="10" fill="#e8b04a" />
            <path d="M250 232 C266 226 276 238 290 232 C302 226 312 236 324 232" fill="none" stroke={PAPER} strokeWidth="2" />
          </g>
          <text x="200" y="286" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="11" fill={INK} opacity="0.6">
            6 stickers · matte vinyl
          </text>
        </g>
      )}

      {kind === "keychain" && (
        <g>
          <Floor id={id} rx={70} cy={270} />
          <circle cx="200" cy="66" r="26" fill="none" stroke="#b8b8b8" strokeWidth="6" />
          <circle cx="200" cy="66" r="26" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.5" />
          <rect x="194" y="88" width="12" height="22" rx="4" fill="#9a9a9a" />
          {/* A city-gate arch, the shape of old Antalya */}
          <path d="M140 262 L140 160 C140 120 168 106 200 106 C232 106 260 120 260 160 L260 262 Z" fill="#c8c8c8" stroke="#8a8a8a" strokeWidth="2" />
          <path d="M170 262 L170 176 C170 156 184 146 200 146 C216 146 230 156 230 176 L230 262 Z" fill={BORDEAUX} />
          <path d="M140 262 L140 160 C140 120 168 106 200 106 C232 106 260 120 260 160 L260 262 Z" fill={`url(#${id}-l)`} />
          <Mark x={182} y={186} w={36} light={false} />
          <text x="200" y="128" textAnchor="middle" fontFamily="Georgia, serif" fontSize="11" fill={INK} opacity="0.7">
            ANTALYA
          </text>
        </g>
      )}

      {kind === "cap" && (
        <g>
          <Floor id={id} rx={130} cy={250} />
          <path d="M96 196 C96 112 150 76 206 76 C262 76 304 112 304 196 Z" fill={color} stroke={edge} strokeWidth="1.5" />
          <path d="M206 76 L206 196 M150 92 C168 120 172 160 170 196 M262 92 C246 120 242 160 244 196" fill="none" stroke={seam} strokeWidth="1.5" />
          <circle cx="206" cy="78" r="6" fill={color} stroke={edge} />
          <path d="M84 196 C120 186 300 186 330 196 C360 206 372 226 350 232 C300 244 140 240 90 226 C70 220 66 202 84 196 Z" fill={color} stroke={edge} strokeWidth="1.5" />
          <path d="M84 196 C120 186 300 186 330 196 C360 206 372 226 350 232 C300 244 140 240 90 226 C70 220 66 202 84 196 Z" fill="#000" opacity="0.14" />
          <Mark x={172} y={116} w={68} light={light} />
          <path d="M96 196 C96 112 150 76 206 76 C262 76 304 112 304 196 Z" fill={`url(#${id}-l)`} />
        </g>
      )}
    </svg>
  );
}
