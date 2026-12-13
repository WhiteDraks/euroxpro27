// EUROXPRO'27 app — dressable hall avatars.
// A look is a handful of choices from fixed lists (kept in step with LOOK in
// lib/api.js), drawn here as small sprites: standing, two walking frames and
// a seated bust, each from the front and from behind. Sprites are cached, so
// a full hall draws each look once.
//
// Colour lists only ever grow at the end: saved looks store colour indexes,
// so a new colour goes last (named lists, like hair, can be reordered) and the dressing room shows swatches in its own order.

export const LOOK_OPTIONS = {
  top: ["tee", "stripes", "shirt", "polo", "turtleneck", "sweater", "hoodie", "denim", "bomber", "leather", "blazer", "suit", "tuxedo", "vest", "coat", "dress", "gown", "mermaid", "sequin", "kaftan", "cepken", "jersey"],
  color: ["#720000", "#b01c1c", "#e8938c", "#f7e5d0", "#f2f2f2", "#1c1c1e", "#1f3a5f", "#2f6db0", "#127c74", "#6b7d2a", "#d9a21b", "#8e6bbf",
    "#e2702e", "#2aa3c4", "#c8507a", "#6a4630", "#9aa3a8", "#2e5d3a", "#e9d8b4", "#141b33", "#0f5e46", "#c9c9d1"],
  pants: ["#1c1c1e", "#2f4a77", "#c9b79c", "#6d6d72", "#720000", "#f2f2f2", "#4b3527", "#2e5d3a", "#f7e5d0", "#1f3a5f"],
  acc: ["none", "cap", "bucket", "beanie", "beret", "fez", "glasses", "aviator", "specs", "headphones", "headband", "hijab", "flowers", "tulip", "tiara"],
  skin: ["#f5d0b5", "#e8b894", "#d09a6e", "#a86f45", "#7a4a2a", "#4f2f1b", "#fde4d0", "#3a2214", "#efc29b", "#8f5b3a"],
  hair: ["short", "flow", "curtain", "quiff", "slick", "pixie", "buzz", "curly", "coily", "afro", "afropuff", "curlybob", "curlylong", "ringlets", "locs", "bob", "long", "wavy", "bun", "manbun", "ponytail", "braids", "none"],
  hc: ["#1c1410", "#4a2c17", "#8a5a2b", "#c99a4b", "#b9b9b9", "#7a1c1c", "#e9d6a0", "#a8431a", "#e07aa5", "#3d6fb6", "#f1e4c3", "#5c2a14"],
  bottom: ["trousers", "jeans", "cargo", "wide", "shorts", "skirt", "maxi", "salvar"],
  shoes: ["#1c1c1e", "#fbfaf4", "#6b4226", "#720000", "#2f6db0", "#d9a21b", "#c9c9d1"],
  extra: ["none", "lanyard", "tie", "bowtie", "scarf", "necklace", "earrings", "watch", "nazar", "bag", "backpack", "camera", "pearls", "clutch", "rose"],
  beard: ["none", "stubble", "short", "full", "long", "mustache", "goatee"],
  face: ["smile", "grin", "calm", "wink"],
  build: ["regular", "slim", "broad"],
  eye: ["#4a2e1c", "#2a170d", "#7a5524", "#4f7a4a", "#4d7fa6", "#6f7a86"],
};
// Keys whose value is a name from the list; the rest are colour indexes.
const NAMED = ["top", "acc", "hair", "bottom", "extra", "beard", "face", "build"];
const KEYS = Object.keys(LOOK_OPTIONS);

// Swatch order in the dressing room (light to dark, or by hue), as indexes.
export const SWATCH_ORDER = {
  color: [0, 1, 14, 2, 12, 10, 18, 3, 4, 21, 16, 5, 19, 6, 7, 13, 8, 20, 17, 9, 15, 11],
  pants: [0, 3, 9, 1, 6, 2, 8, 5, 7, 4],
  shoes: [0, 1, 2, 3, 4, 5, 6],
  skin: [6, 0, 8, 1, 2, 3, 9, 4, 5, 7],
  hc: [0, 1, 11, 2, 7, 3, 6, 10, 4, 5, 8, 9],
};

// Eye colour from skin and hair until someone picks one.
// The organizing committee's default: bordeaux "CC" jersey.
export const TEAM_LOOK = { top: "jersey", color: 0, pants: 0, acc: "none", skin: 1, hair: "short", hc: 1, bottom: "trousers", shoes: 0, extra: "lanyard", beard: "none", face: "smile" };

function hash(s) {
  let h = 2166136261;
  for (const ch of String(s || "")) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

// Anyone who hasn't dressed their avatar yet gets a steady look from their id,
// so a full hall is varied rather than a wall of one colour.
export function lookFor(p, fallback) {
  const v = p?.look;
  if (v && typeof v === "object") return normalize(v);
  if (fallback) return normalize(fallback);
  let h = hash(p?.id || p?.name);
  const pick = (n) => {
    const r = h % n;
    h = Math.floor(h / n) ^ ((h << 7) >>> 0);
    h >>>= 0;
    return r;
  };
  const any = (list) => list[pick(list.length)];
  const top = any(["tee", "tee", "hoodie", "suit", "jersey", "dress", "shirt", "polo", "sweater", "blazer", "bomber", "stripes", "turtleneck", "denim", "leather", "coat", "vest", "tuxedo", "gown", "sequin", "mermaid"]);
  const hair = any(["short", "long", "bun", "curly", "ponytail", "wavy", "buzz", "quiff", "flow", "curtain", "short", "long", "bob", "pixie", "slick", "manbun", "locs", "coily", "curlybob", "ringlets", "curlylong", "afropuff"]);
  const longHair = ["long", "bun", "ponytail", "wavy", "bob", "pixie", "curlybob", "ringlets", "curlylong", "afropuff"].includes(hair);
  return normalize({
    top,
    color: pick(LOOK_OPTIONS.color.length),
    pants: any([0, 0, 1, 1, 2, 3, 9, 6]),
    acc: any(["none", "none", "none", "none", "none", "glasses", "cap", "headphones", "beanie", "specs", "bucket", "aviator"]),
    skin: pick(LOOK_OPTIONS.skin.length),
    hair,
    hc: any([0, 0, 1, 1, 2, 3, 6, 7]),
    bottom: top === "dress" ? "trousers" : any(["trousers", "trousers", "jeans", "jeans", longHair ? "skirt" : "shorts"]),
    shoes: any([0, 0, 1, 1, 2]),
    extra: any(["none", "none", "lanyard", "lanyard", "lanyard", "scarf", "necklace", "bag", "watch", "backpack", "camera", longHair ? "earrings" : "watch"]),
    beard: longHair ? "none" : any(["none", "none", "none", "stubble", "short", "full", "mustache"]),
    face: any(["smile", "smile", "smile", "grin", "calm"]),
    build: any(["regular", "regular", "regular", "slim", "broad"]),
    eye: any([0, 0, 0, 1, 1, 2, 3, 4, 5]),
  });
}

export function normalize(v) {
  const o = LOOK_OPTIONS;
  const out = {};
  for (const k of KEYS) {
    if (NAMED.includes(k)) out[k] = o[k].includes(v?.[k]) ? v[k] : o[k][0];
    else out[k] = Number.isInteger(v?.[k]) && v[k] >= 0 && v[k] < o[k].length ? v[k] : 0;
  }
  return out;
}
const lookKey = (l) => KEYS.map((k) => l[k]).join(".");

// A different, sensible outfit for the dice button.
export function randomLook() {
  const o = LOOK_OPTIONS;
  const r = (n) => Math.floor(Math.random() * n);
  const any = (list) => list[r(list.length)];
  const l = {};
  for (const k of KEYS) l[k] = NAMED.includes(k) ? any(o[k]) : r(o[k].length);
  // Keep the dice from stacking every extra at once.
  if (Math.random() < 0.45) l.acc = "none";
  if (Math.random() < 0.55) l.beard = "none";
  if (Math.random() < 0.3) l.extra = "none";
  if (l.acc === "hijab") l.beard = "none";
  return l;
}

// Takes "#rrggbb" or an "rgb(r,g,b)" from an earlier shade().
function rgbOf(c) {
  if (c[0] === "#") {
    const n = parseInt(c.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  return c.slice(c.indexOf("(") + 1).split(",").map((v) => parseFloat(v));
}
function shade(hex, k) {
  const f = (v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  const [r, g, b] = rgbOf(hex);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
const lum = (hex) => {
  const [r, g, b] = rgbOf(hex);
  return r * 0.3 + g * 0.59 + b * 0.11;
};
const light = (hex) => lum(hex) > 170;
const close = (a, b) => Math.abs(lum(a) - lum(b)) < 40;

// Logical box of a standing figure; the seated bust is its top BUST_H.
export const FIG_W = 48;
export const FIG_H = 112;
export const BUST_H = 58;
// Everything above the neck is drawn in a "head space" (a round head at
// 24,16, radius 11) and then shrunk and slightly narrowed onto the body, so
// the figure has adult proportions (about seven heads tall). HEAD is where
// the head lands in the sprite: the hall clips photo faces to it.
const HS = { x: 24, y: 10.4, sx: 0.72, sy: 0.78 };
const BODY = { y0: 109, sy: 1.08 };
export const HEAD = { x: 24, y: 10.4 + 0.6, r: 8.2 };
function headSpace(x) {
  x.translate(HS.x, HS.y);
  x.scale(HS.sx, HS.sy);
  x.translate(-24, -16);
}
const BUILD = { regular: 1, slim: 0.9, broad: 1.12 };
function bodySpace(x, look) {
  x.translate(24, BODY.y0);
  x.scale(BUILD[look?.build] || 1, BODY.sy);
  x.translate(-24, -BODY.y0);
}
const TAU = Math.PI * 2;
const OUTLINE = "rgba(40,20,16,0.16)";
const GOLD = "#d9a21b";

function rr(x, X, Y, w, h, r) {
  x.beginPath();
  x.moveTo(X + r, Y);
  x.arcTo(X + w, Y, X + w, Y + h, r);
  x.arcTo(X + w, Y + h, X, Y + h, r);
  x.arcTo(X, Y + h, X, Y, r);
  x.arcTo(X, Y, X + w, Y, r);
  x.closePath();
}
function dot(x, cx, cy, r, fill) {
  x.fillStyle = fill;
  x.beginPath();
  x.arc(cx, cy, r, 0, TAU);
  x.fill();
}
function line(x, pts, color, w) {
  x.strokeStyle = color;
  x.lineWidth = w;
  x.beginPath();
  x.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]);
  x.stroke();
}

const LONG_SLEEVE = ["suit", "tuxedo", "hoodie", "kaftan", "shirt", "sweater", "blazer", "bomber", "cepken", "turtleneck", "denim", "leather", "coat", "vest"];
const COVERS_LEGS = { dress: 90, kaftan: 100, gown: 104, mermaid: 104, sequin: 80 };
// Gala gowns: bare shoulders and arms; the long ones hide the legs.
const SLEEVELESS = ["gown", "mermaid", "sequin"];
const FLOOR = ["gown", "mermaid"];

// Draws one figure into ctx in the 48 x 112 box.
// pose: "stand" | "walk1" | "walk2"; view: "front" | "back".
function drawFigure(x, look, pose, view, { badge = "", accOnly = false } = {}) {
  const front = view === "front";
  const step = pose === "walk1" ? 1 : pose === "walk2" ? -1 : 0;
  x.lineJoin = "round";
  x.lineCap = "round";
  if (accOnly) {
    x.save();
    headSpace(x);
    drawAcc(x, look, front, true);
    x.restore();
    return;
  }
  const O = LOOK_OPTIONS;
  const top = O.color[look.color];
  const skin = O.skin[look.skin];
  const hijab = look.acc === "hijab";

  x.save();
  headSpace(x);
  if (!hijab) {
    hairVolume(x, look);
    hairLayer(x, look, front, false);
  }
  x.restore();

  x.save();
  bodySpace(x, look);
  drawLegs(x, look, step);
  // neck with a soft shadow under the jaw
  const ng = x.createLinearGradient(0, 16, 0, 29);
  ng.addColorStop(0, shade(skin, -0.3));
  ng.addColorStop(0.55, shade(skin, -0.12));
  ng.addColorStop(1, shade(skin, -0.06));
  x.fillStyle = ng;
  x.beginPath();
  x.moveTo(21.2, 15);
  x.lineTo(26.8, 15);
  x.quadraticCurveTo(26.6, 24, 29, 28.5);
  x.lineTo(19, 28.5);
  x.quadraticCurveTo(21.4, 24, 21.2, 15);
  x.closePath();
  x.fill();
  drawTorso(x, look, front, badge);
  drawArms(x, look, step);
  drawExtra(x, look, front, top);
  x.restore();

  x.save();
  headSpace(x);
  // Long hair falls over the ears, so they are left out.
  if (!hijab && !["long", "wavy", "flow", "bob", "locs", "curlybob", "curlylong", "ringlets"].includes(look.hair)) {
    // ears with a little inner shade
    for (const ex of [13.4, 34.6]) {
      x.fillStyle = shade(skin, -0.06);
      x.beginPath();
      x.ellipse(ex, 17.6, 2.3, 3.4, 0, 0, TAU);
      x.fill();
      x.fillStyle = shade(skin, -0.22);
      x.beginPath();
      x.ellipse(ex + (ex < 24 ? 0.4 : -0.4), 17.8, 1, 2, 0, 0, TAU);
      x.fill();
    }
  }
  // face: rounded skull narrowing to the jaw and chin
  const hg = x.createRadialGradient(21, 13, 2, 24, 17, 14);
  hg.addColorStop(0, shade(skin, 0.16));
  hg.addColorStop(0.65, skin);
  hg.addColorStop(1, shade(skin, -0.16));
  x.fillStyle = hg;
  facePath(x);
  x.fill();
  x.strokeStyle = OUTLINE;
  x.lineWidth = 1.1;
  x.stroke();

  if (front) drawFace(x, look);
  if (look.extra === "earrings" && !hijab) {
    // small gold hoops at the lobes
    x.strokeStyle = GOLD;
    x.lineWidth = 0.8;
    for (const ex of front ? [13.6, 34.4] : [13.2, 34.8]) {
      x.beginPath();
      x.arc(ex, 22.4, 1.5, 0, TAU);
      x.stroke();
    }
  }
  if (!hijab) {
    x.save();
    hairVolume(x, look);
    hairLayer(x, look, front, true);
    x.restore();
  }
  drawAcc(x, look, front, false);
  x.restore();
}

// Hair is drawn a little larger than the skull it sits on, so it has body
// instead of being painted onto the head. Close crops stay close.
function hairVolume(x, look) {
  const k = { buzz: [1.03, 1.03], none: [1, 1], afro: [1.05, 1.05], afropuff: [1.05, 1.05], coily: [1.06, 1.06], curly: [1.1, 1.08], slick: [1.05, 1.05], pixie: [1.07, 1.07], manbun: [1.05, 1.05], short: [1.07, 1.07], quiff: [1.07, 1.07] }[look.hair] || [1.09, 1.08];
  x.translate(24, 18);
  x.scale(k[0], k[1]);
  x.translate(-24, -18);
}

function facePath(x) {
  x.beginPath();
  x.moveTo(13, 15.5);
  x.arc(24, 15.5, 11, Math.PI, 0);
  x.bezierCurveTo(35.2, 21.6, 32.6, 25.6, 28.4, 27.6);
  x.quadraticCurveTo(24, 29.8, 19.6, 27.6);
  x.bezierCurveTo(15.4, 25.6, 12.8, 21.6, 13, 15.5);
  x.closePath();
}

// ---- body shapes ----------------------------------------------------------
// A tapered, curved limb: a quadratic path from p0 through p1 to p2 whose
// width eases from w0 to w1 to w2, filled with light from the left.
function limb(x, p0, p1, p2, w0, w1, w2, color) {
  const N = 12, L = [], R = [];
  let minX = 99, maxX = -99;
  for (let i = 0; i <= N; i++) {
    const t = i / N, u = 1 - t;
    const px = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0];
    const py = u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1];
    const dx = 2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
    const dy = 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
    const d = Math.hypot(dx, dy) || 1;
    const e = t < 0.5 ? t * 2 : (t - 0.5) * 2;
    const k = (1 - Math.cos(e * Math.PI)) / 2;
    const w = (t < 0.5 ? w0 + (w1 - w0) * k : w1 + (w2 - w1) * k) / 2;
    L.push([px - (dy / d) * w, py + (dx / d) * w]);
    R.push([px + (dy / d) * w, py - (dx / d) * w]);
    minX = Math.min(minX, px - w);
    maxX = Math.max(maxX, px + w);
  }
  const g = x.createLinearGradient(minX, 0, maxX, 0);
  g.addColorStop(0, shade(color, 0.08));
  g.addColorStop(0.45, color);
  g.addColorStop(1, shade(color, -0.16));
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i <= N; i++) x.lineTo(L[i][0], L[i][1]);
  x.arc(p2[0], p2[1], w2 / 2, Math.atan2(L[N][1] - p2[1], L[N][0] - p2[0]), Math.atan2(R[N][1] - p2[1], R[N][0] - p2[0]), true);
  for (let i = N; i >= 0; i--) x.lineTo(R[i][0], R[i][1]);
  x.arc(p0[0], p0[1], w0 / 2, Math.atan2(R[0][1] - p0[1], R[0][0] - p0[0]), Math.atan2(L[0][1] - p0[1], L[0][0] - p0[0]), true);
  x.closePath();
  x.fill();
}

// ---- legs and shoes -------------------------------------------------------
function drawLegs(x, look, step) {
  const O = LOOK_OPTIONS;
  const pants = O.pants[look.pants];
  const skin = O.skin[look.skin];
  const shoe = O.shoes[look.shoes];
  const covered = COVERS_LEGS[look.top];
  const B = FLOOR.includes(look.top) ? "floor" : covered ? "bare" : look.bottom;
  const legSkin = shade(skin, -0.06);
  // leg lines: hip, knee, ankle
  const legs = [-1, 1].map((side) => {
    const swing = step * side * 4;
    const hip = [24 + side * 5.4, 63];
    const knee = [24 + side * 5 + swing * 0.5, 83];
    const ankle = [24 + side * 4.8 + swing, 101];
    return { side, swing, hip, knee, ankle };
  });
  const bare = (L, from = 0) => {
    // thigh, knee and calf as one tapered shape
    if (from < 1) limb(x, L.hip, L.knee, [L.ankle[0], L.ankle[1] + 1], 10, 6.6, 4.6, legSkin);
    else limb(x, [ (L.hip[0] + L.knee[0]) / 2, 76], L.knee, [L.ankle[0], L.ankle[1] + 1], 8, 6.4, 4.6, legSkin);
    // calf curve
    x.strokeStyle = shade(skin, -0.2);
    x.globalAlpha = 0.35;
    x.lineWidth = 0.6;
    x.beginPath();
    x.moveTo(L.knee[0] + L.side * 2.6, L.knee[1] + 2);
    x.quadraticCurveTo(L.knee[0] + L.side * 3.4, L.knee[1] + 7, L.ankle[0] + L.side * 1.8, L.ankle[1] - 4);
    x.stroke();
    x.globalAlpha = 1;
  };
  for (const L of legs) {
    const { side, hip, knee, ankle } = L;
    if (B === "floor") {
      // the gown falls over the legs; only the shoes show
    } else if (B === "bare" || B === "skirt" || B === "maxi") {
      if (B !== "maxi") bare(L, B === "skirt" ? 1 : 0);
    } else if (B === "shorts") {
      bare(L, 1);
      limb(x, [hip[0] - side * 0.3, 62], [hip[0] + (knee[0] - hip[0]) * 0.4, 72], [hip[0] + (knee[0] - hip[0]) * 0.8, 79.5], 11.6, 11, 10.4, shade(pants, -0.04));
      line(x, [knee[0] - 5.2, 79.4, knee[0] + 5.4, 79.4], shade(pants, -0.3), 1);
    } else if (B === "salvar") {
      limb(x, hip, [knee[0], knee[1] + 2], [ankle[0], ankle[1] - 1], 12.4, 14, 7.6, pants);
      x.strokeStyle = shade(pants, -0.32);
      x.lineWidth = 0.9;
      for (const yy of [74, 82, 89, 95]) {
        const cx = hip[0] + (ankle[0] - hip[0]) * ((yy - 63) / 38);
        x.beginPath();
        x.moveTo(cx - 5, yy);
        x.quadraticCurveTo(cx, yy + 2.4, cx + 5, yy);
        x.stroke();
      }
      line(x, [ankle[0] - 3.6, 99.4, ankle[0] + 3.6, 99.4], GOLD, 1.6);
    } else {
      // trousers, jeans, cargo, wide-leg: cloth hangs from the hip
      const wide = B === "wide";
      const w = B === "jeans" ? [11.2, 8.8, 7.6] : wide ? [12, 12.6, 13.6] : B === "cargo" ? [12, 10.4, 9] : [11.6, 9.6, 8.8];
      limb(x, hip, knee, [ankle[0] + (wide ? side * 1 : 0), ankle[1] + (wide ? 2 : 0)], w[0], w[1], w[2], shade(pants, -0.02));
      // crease, seams and pockets
      x.globalAlpha = 0.5;
      line(x, [hip[0] + side * 0.6, 68, knee[0] + side * 0.4, knee[1], ankle[0] + side * 0.2, 99], shade(pants, -0.25), 0.6);
      x.globalAlpha = 1;
      if (B === "jeans") {
        line(x, [hip[0] + side * 4, 66, knee[0] + side * 3.6, knee[1], ankle[0] + side * 3, 99], "rgba(233,190,110,0.32)", 0.5);
        line(x, [ankle[0] - 3.8, 98.8, ankle[0] + 3.8, 98.8], shade(pants, 0.2), 1.6);
      }
      if (B === "cargo") {
        x.fillStyle = shade(pants, -0.12);
        rr(x, knee[0] + side * 1.2 - 3, 74, 6, 6.4, 1);
        x.fill();
        line(x, [knee[0] + side * 1.2 - 3, 75.6, knee[0] + side * 1.2 + 3, 75.6], shade(pants, -0.32), 0.7);
        line(x, [ankle[0] - 4.2, 97.6, ankle[0] + 4.2, 97.6], shade(pants, -0.3), 1);
      }
      if (look.top === "tuxedo") {
        // satin stripe down the outer seam
        const sat = lum(pants) < 70 ? "rgba(255,255,255,0.22)" : "rgba(12,12,12,0.55)";
        line(x, [hip[0] + side * 5, 64, knee[0] + side * (w[1] / 2 - 0.5), knee[1], ankle[0] + side * (w[2] / 2 - 0.4), 99], sat, 0.9);
      }
      if (wide) {
        x.globalAlpha = 0.35;
        line(x, [knee[0] - side * 2, knee[1], ankle[0] - side * 3.4, 102], shade(pants, -0.3), 0.6);
        x.globalAlpha = 1;
      }
    }
    // shoe: rounded toe, a heel, a sole and laces on light shoes
    const sx = ankle[0];
    const sg = x.createLinearGradient(sx - 6, 0, sx + 6, 0);
    sg.addColorStop(0, shade(shoe, 0.12));
    sg.addColorStop(1, shade(shoe, -0.25));
    x.fillStyle = sg;
    x.beginPath();
    x.moveTo(sx - 3.4, 100.6);
    x.quadraticCurveTo(sx, 99.6, sx + 3.4, 100.6);
    x.quadraticCurveTo(sx + side * 0 + 5.6, 104.4, sx + 5.2, 107);
    x.lineTo(sx - 5.2, 107);
    x.quadraticCurveTo(sx - 5.6, 104.4, sx - 3.4, 100.6);
    x.closePath();
    x.fill();
    x.fillStyle = light(shoe) ? "#d4cdbd" : shade(shoe, -0.45);
    rr(x, sx - 5.4, 106.2, 10.8, 2, 1);
    x.fill();
    if (light(shoe)) {
      x.strokeStyle = "rgba(60,50,40,0.45)";
      x.lineWidth = 0.5;
      for (const yy of [102, 103.4]) {
        x.beginPath();
        x.moveTo(sx - 1.8, yy);
        x.lineTo(sx + 1.8, yy);
        x.stroke();
      }
    }
    x.globalAlpha = 0.3;
    dot(x, sx - 2.2, 103.2, 1, "#ffffff");
    x.globalAlpha = 1;
  }
  if (B === "skirt" || B === "maxi") {
    const end = B === "maxi" ? 99 : 84;
    const g = x.createLinearGradient(0, 62, 0, end);
    g.addColorStop(0, shade(pants, 0.06));
    g.addColorStop(1, shade(pants, -0.22));
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(12.4, 61);
    x.lineTo(35.6, 61);
    x.quadraticCurveTo(38.4 + step * 0.6, 72, 39.6 + step, end);
    x.quadraticCurveTo(24, end + 3, 8.4 + step, end);
    x.quadraticCurveTo(9.6 + step * 0.6, 72, 12.4, 61);
    x.closePath();
    x.fill();
    x.strokeStyle = shade(pants, -0.3);
    x.globalAlpha = 0.5;
    for (const px of [16, 20, 24, 28, 32]) line(x, [px, 64, px + (px - 24) * 0.4, end], shade(pants, -0.3), 0.6);
    x.globalAlpha = 1;
  }
}

// ---- arms -----------------------------------------------------------------
function drawArms(x, look, step) {
  const O = LOOK_OPTIONS;
  const top = O.color[look.color];
  const skin = O.skin[look.skin];
  const T = look.top;
  const sleeveColor = T === "cepken" || T === "vest" ? "#fbfaf4" : T === "leather" ? "#1f1b1b" : T === "denim" ? "#4a6d9c" : shade(top, 0.02);
  const long = LONG_SLEEVE.includes(T);
  for (const side of [-1, 1]) {
    const swing = -step * side * 5;
    const sh = [24 + side * 12.3, 32.4];
    const el = [24 + side * 15 + swing * 0.45, 46];
    const wr = [24 + side * 15.4 + swing, 61];
    // bare arm: shoulder, elbow, wrist
    limb(x, sh, el, wr, 7, 5.4, 4, shade(skin, -0.03));
    // sleeve over it
    if (SLEEVELESS.includes(T)) {
      // bare arms; the mermaid gown has one strap over the left shoulder
    } else if (long) {
      limb(x, [sh[0], sh[1] - 0.6], el, [wr[0], wr[1] - 2.4], 8.4, 7, 6, sleeveColor);
      const cuff = T === "sweater" || T === "bomber" || T === "turtleneck" ? shade(sleeveColor, -0.25) : T === "suit" || T === "blazer" || T === "coat" || T === "tuxedo" ? "#fbfaf4" : shade(sleeveColor, -0.2);
      x.globalAlpha = 0.6;
      line(x, [wr[0] - 2.8, wr[1] - 2.6, wr[0] + 2.8, wr[1] - 2.6], cuff, 1.3);
      x.globalAlpha = 1;
      x.globalAlpha = 0.25;
      line(x, [el[0] - side * 1.6, el[1] - 1.4, el[0] + side * 0.6, el[1] + 1.4], shade(sleeveColor, -0.4), 0.6);
      x.globalAlpha = 1;
    } else {
      const mid = [(sh[0] + el[0]) / 2, 38];
      limb(x, [sh[0], sh[1] - 0.6], mid, [sh[0] + (el[0] - sh[0]) * 0.75, 42.4], 8.6, 8.2, 7.8, sleeveColor);
      x.globalAlpha = 0.4;
      line(x, [sh[0] + (el[0] - sh[0]) * 0.75 - 3.4, 42.4, sh[0] + (el[0] - sh[0]) * 0.75 + 3.4, 42.4], shade(sleeveColor, -0.3), 0.7);
      x.globalAlpha = 1;
    }
    if (look.extra === "watch" && side === -1) {
      x.fillStyle = "#2a2a2c";
      x.fillRect(wr[0] - 2.4, wr[1] - 1.6, 4.8, 1.8);
      dot(x, wr[0], wr[1] - 0.7, 1.5, GOLD);
      dot(x, wr[0], wr[1] - 0.7, 1, "#fbfaf4");
    }
    // hand: palm, thumb and fingers
    const [hx, hy] = [wr[0], wr[1] + 2.6];
    x.fillStyle = shade(skin, -0.04);
    x.beginPath();
    x.ellipse(hx, hy, 2.5, 3.5, side * 0.1, 0, TAU);
    x.fill();
    x.beginPath();
    x.ellipse(hx - side * 2, hy - 1, 1, 2, -side * 0.5, 0, TAU);
    x.fill();
    x.strokeStyle = shade(skin, -0.26);
    x.lineWidth = 0.45;
    x.beginPath();
    for (const fx of [-1, 0.2, 1.3]) {
      x.moveTo(hx + fx, hy + 1.4);
      x.lineTo(hx + fx, hy + 3.2);
    }
    x.stroke();
    if (look.extra === "clutch" && side === 1) {
      // an evening clutch tucked under the right forearm
      const cx = (el[0] + wr[0]) / 2 - 1.2, cy = (el[1] + wr[1]) / 2 + 0.5;
      x.save();
      x.translate(cx, cy);
      x.rotate(-1.25);
      const cg = x.createLinearGradient(-5, -3, 5, 3);
      cg.addColorStop(0, "#f3d98a");
      cg.addColorStop(0.5, GOLD);
      cg.addColorStop(1, "#9c7414");
      x.fillStyle = cg;
      rr(x, -5, -2.8, 10, 5.6, 1.3);
      x.fill();
      x.fillStyle = "rgba(12,12,12,0.22)";
      x.beginPath();
      x.moveTo(-5, -1.8);
      x.lineTo(5, -1.8);
      x.lineTo(0, 1);
      x.closePath();
      x.fill();
      dot(x, 0, 0.8, 0.75, "#fbfaf4");
      x.restore();
    }
  }
}

// ---- torso ----------------------------------------------------------------
function torsoPath(x, look) {
  x.beginPath();
  const T = look.top;
  if (SLEEVELESS.includes(T)) {
    // strapless sweetheart bodice (straps are drawn on top)
    x.moveTo(12.4, 36.4);
    x.quadraticCurveTo(14.6, 32.2, 18.6, 32.6);
    x.quadraticCurveTo(22.4, 33, 24, 36.2);
    x.quadraticCurveTo(25.6, 33, 29.4, 32.6);
    x.quadraticCurveTo(33.4, 32.2, 35.6, 36.4);
    x.bezierCurveTo(36.4, 44, 34.4, 49, 34.6, 54);
    if (T === "gown") {
      // full skirt to the floor
      x.bezierCurveTo(38, 66, 43, 86, 45, 104);
      x.quadraticCurveTo(24, 108.4, 3, 104);
      x.bezierCurveTo(5, 86, 10, 66, 13.4, 54);
    } else if (T === "mermaid") {
      // fitted over the hips to the knee, then a fishtail flare
      x.bezierCurveTo(36.8, 60, 37.2, 66, 36, 74);
      x.bezierCurveTo(35, 82, 33, 88, 34.4, 92);
      x.bezierCurveTo(37, 98, 42, 102, 44, 105);
      x.quadraticCurveTo(24, 108.6, 4, 105);
      x.bezierCurveTo(6, 102, 11, 98, 13.6, 92);
      x.bezierCurveTo(15, 88, 13, 82, 12, 74);
      x.bezierCurveTo(10.8, 66, 11.2, 60, 13.4, 54);
    } else {
      // sequin cocktail dress, a little above the knee
      x.bezierCurveTo(36.6, 60, 37.6, 68, 38.6, 80);
      x.quadraticCurveTo(24, 82.4, 9.4, 80);
      x.bezierCurveTo(10.4, 68, 11.4, 60, 13.4, 54);
    }
    x.bezierCurveTo(13.6, 49, 11.6, 44, 12.4, 36.4);
    x.closePath();
    return;
  }
  // sloping shoulders from the neck
  x.moveTo(10.2, 35);
  x.bezierCurveTo(10.2, 30, 13, 28.4, 19, 27.2);
  x.lineTo(29, 27.2);
  x.bezierCurveTo(35, 28.4, 37.8, 30, 37.8, 35);
  if (look.top === "dress") {
    x.lineTo(35, 54);
    x.lineTo(42, 89);
    x.quadraticCurveTo(24, 93, 6, 89);
    x.lineTo(13, 54);
  } else if (look.top === "kaftan") {
    x.lineTo(39.5, 100);
    x.lineTo(8.5, 100);
  } else if (look.top === "coat") {
    x.bezierCurveTo(38.6, 46, 37, 56, 37.6, 66);
    x.lineTo(39, 88);
    x.lineTo(9, 88);
    x.lineTo(10.4, 66);
    x.bezierCurveTo(11, 56, 9.4, 46, 10, 34);
  } else if (look.top === "blazer" || look.top === "suit" || look.top === "tuxedo") {
    x.lineTo(37.5, 70);
    x.lineTo(10.5, 70);
  } else {
    // chest, a slightly narrower waist, then the hips
    x.bezierCurveTo(38.4, 44, 35.8, 52, 36.2, 60);
    x.lineTo(37, 67.4);
    x.quadraticCurveTo(24, 69.2, 11, 67.4);
    x.lineTo(11.8, 60);
    x.bezierCurveTo(12.2, 52, 9.6, 44, 10, 34);
  }
  x.closePath();
}

// Drape, sheen and sparkle on the gala gowns (drawn inside the dress clip).
function galaFabric(x, look, front, top) {
  const T = look.top;
  const dk = shade(top, -0.38), lt = hairLight(top, 0.35);
  let seed = 11;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  if (T === "gown" || T === "mermaid") {
    // long folds falling from the waist (or the knee for the fishtail)
    const from = T === "gown" ? 56 : 90;
    const folds = T === "gown" ? [-15, -10, -5, 0, 5, 10, 15] : [-14, -8, -3, 3, 8, 14];
    for (const f of folds) {
      const x0 = 24 + f * (T === "gown" ? 0.62 : 0.55), x1 = 24 + f * (T === "gown" ? 1.32 : 1.28);
      x.globalAlpha = 0.28;
      line(x, [x0, from, (x0 + x1) / 2 + 0.6, (from + 104) / 2, x1, 104], dk, 1.1);
      x.globalAlpha = 0.18;
      line(x, [x0 + 1.4, from + 2, (x0 + x1) / 2 + 2, (from + 104) / 2, x1 + 1.8, 104], lt, 0.9);
    }
    if (T === "mermaid") {
      // gathered drape across the hips
      x.globalAlpha = 0.3;
      for (const yy of [60, 65, 70]) {
        x.strokeStyle = dk;
        x.lineWidth = 0.6;
        x.beginPath();
        x.moveTo(12, yy + 4);
        x.quadraticCurveTo(24, yy - 2, 36.4, yy - 4);
        x.stroke();
      }
    }
    x.globalAlpha = 1;
  }
  if (T === "sequin") {
    // rows of tiny sequins catching the light
    for (let yy = 33.5; yy < 81; yy += 1.6) {
      const off = ((yy - 33.5) / 1.6) % 2 ? 0.8 : 0;
      for (let xx = 9 + off; xx < 40; xx += 1.6) {
        const r = rnd();
        x.globalAlpha = r < 0.15 ? 0.75 : 0.32;
        x.fillStyle = r < 0.5 ? lt : dk;
        x.beginPath();
        x.arc(xx, yy, 0.55, 0, TAU);
        x.fill();
      }
    }
    x.globalAlpha = 1;
  }
  // a few sparkles
  const n = T === "sequin" ? 9 : 6;
  x.fillStyle = "#ffffff";
  for (let i = 0; i < n; i++) {
    const sx = 14 + rnd() * 20, sy = 36 + rnd() * (T === "sequin" ? 42 : 60), r = 0.7 + rnd() * 0.7;
    x.globalAlpha = 0.55 + rnd() * 0.35;
    x.beginPath();
    x.moveTo(sx, sy - r * 1.8);
    x.quadraticCurveTo(sx, sy, sx + r * 1.8, sy);
    x.quadraticCurveTo(sx, sy, sx, sy + r * 1.8);
    x.quadraticCurveTo(sx, sy, sx - r * 1.8, sy);
    x.quadraticCurveTo(sx, sy, sx, sy - r * 1.8);
    x.fill();
  }
  x.globalAlpha = 1;
  // sheen along the bodice edge
  x.globalAlpha = 0.3;
  x.strokeStyle = lt;
  x.lineWidth = 0.8;
  x.beginPath();
  x.moveTo(13.4, 36.8);
  x.quadraticCurveTo(15, 33.4, 18.6, 33.6);
  x.moveTo(29.4, 33.6);
  x.quadraticCurveTo(33, 33.4, 34.6, 36.8);
  x.stroke();
  x.globalAlpha = 1;
}

function drawTorso(x, look, front, badge) {
  const O = LOOK_OPTIONS;
  const top = O.color[look.color];
  const T = look.top;
  const ink = light(top) ? "rgba(12,12,12,0.55)" : "rgba(251,250,244,0.88)";
  // jackets keep their own colour; the picked colour goes on what's under them
  const base = T === "denim" ? "#4a6d9c" : T === "leather" ? "#1f1b1b" : top;
  const gala = SLEEVELESS.includes(T);
  if (gala) {
    // bare shoulders and collarbones above the bodice
    const skin = O.skin[look.skin];
    const kg = x.createLinearGradient(0, 26, 0, 40);
    kg.addColorStop(0, shade(skin, -0.08));
    kg.addColorStop(1, shade(skin, -0.02));
    x.fillStyle = kg;
    x.beginPath();
    x.moveTo(10.6, 36);
    x.bezierCurveTo(10.2, 30, 13, 28.4, 19, 27.2);
    x.lineTo(29, 27.2);
    x.bezierCurveTo(35, 28.4, 37.8, 30, 37.4, 36);
    x.lineTo(35.6, 40);
    x.lineTo(12.4, 40);
    x.closePath();
    x.fill();
    if (front) {
      x.globalAlpha = 0.35;
      line(x, [17, 30.4, 20.4, 30.8, 22.8, 29.8], shade(skin, -0.28), 0.5);
      line(x, [31, 30.4, 27.6, 30.8, 25.2, 29.8], shade(skin, -0.28), 0.5);
      x.globalAlpha = 1;
    }
  }
  const g = x.createLinearGradient(0, 27, 0, T === "kaftan" ? 100 : T === "coat" ? 88 : FLOOR.includes(T) ? 106 : T === "sequin" ? 80 : 70);
  g.addColorStop(0, shade(base, 0.1));
  g.addColorStop(1, shade(base, -0.24));
  x.fillStyle = g;
  torsoPath(x, look);
  x.fill();
  // soft side shading for volume
  x.save();
  torsoPath(x, look);
  x.clip();
  const sg = x.createLinearGradient(8, 0, 40, 0);
  sg.addColorStop(0, "rgba(12,12,12,0.16)");
  sg.addColorStop(0.3, "rgba(255,255,255,0.05)");
  sg.addColorStop(0.75, "rgba(12,12,12,0)");
  sg.addColorStop(1, "rgba(12,12,12,0.2)");
  x.fillStyle = sg;
  x.fillRect(0, 20, 48, 85);
  // a few soft fabric folds
  x.strokeStyle = "rgba(12,12,12,0.12)";
  x.lineWidth = 0.9;
  x.beginPath();
  x.moveTo(13, 56);
  x.quadraticCurveTo(17, 58.5, 20, 57);
  x.moveTo(35, 55);
  x.quadraticCurveTo(31, 58, 28, 57.4);
  x.moveTo(14.5, 33);
  x.quadraticCurveTo(16.5, 38, 15, 42);
  x.moveTo(33.5, 33);
  x.quadraticCurveTo(31.5, 38, 33, 42);
  x.stroke();

  if (["cepken", "blazer", "vest", "coat"].includes(T)) {
    // shirt / tee underneath
    x.fillStyle = T === "cepken" || T === "vest" ? "#fbfaf4" : close(top, "#fbfaf4") ? "#1c1c1e" : "#fbfaf4";
    if (front) x.fillRect(19, 26, 10, T === "coat" ? 22 : 46);
  }
  if ((T === "denim" || T === "leather") && front) {
    // the tee under an open jacket, in the picked colour
    const tg = x.createLinearGradient(0, 27, 0, 68);
    tg.addColorStop(0, shade(top, 0.08));
    tg.addColorStop(1, shade(top, -0.2));
    x.fillStyle = tg;
    x.beginPath();
    x.moveTo(18, 26);
    x.lineTo(30, 26);
    x.lineTo(28.4, 68);
    x.lineTo(19.6, 68);
    x.closePath();
    x.fill();
  }
  if (T === "stripes") {
    const st = light(top) ? "#1f3a5f" : "#f7e5d0";
    x.fillStyle = st;
    for (let yy = 33; yy < 68; yy += 4.2) x.fillRect(0, yy, 48, 1.7);
  }
  if (T === "tuxedo" && front) {
    // pleated dress shirt with studs
    x.fillStyle = "#fbfaf4";
    x.beginPath();
    x.moveTo(18, 27);
    x.lineTo(30, 27);
    x.lineTo(24, 53);
    x.closePath();
    x.fill();
    x.globalAlpha = 0.5;
    for (const px of [22.2, 25.8]) line(x, [px, 31, 24 + (px - 24) * 0.4, 47], "#c9c3b5", 0.45);
    x.globalAlpha = 1;
    for (const yy of [35.5, 40, 44.5]) dot(x, 24, yy, 0.6, "#1c1c1e");
  }
  if (gala) galaFabric(x, look, front, top);
  if (T === "suit" && front) {
    x.fillStyle = "#fbfaf4";
    x.beginPath();
    x.moveTo(18.5, 27);
    x.lineTo(29.5, 27);
    x.lineTo(24, 48);
    x.closePath();
    x.fill();
  }
  x.restore();

  x.strokeStyle = shade(base, -0.45);
  x.globalAlpha = 0.45;
  x.lineWidth = 0.7;
  torsoPath(x, look);
  x.stroke();
  x.globalAlpha = 1;

  if (T === "suit" || T === "blazer") {
    if (front) {
      // lapels
      x.fillStyle = shade(top, -0.18);
      for (const s of [-1, 1]) {
        x.beginPath();
        x.moveTo(24 + s * 5.5, 27);
        x.lineTo(24 + s * 9.5, 30);
        x.lineTo(24 + s * 6.5, 36);
        x.lineTo(24 + s * 8, 38);
        x.lineTo(24 + s * (T === "suit" ? 0.5 : 4.6), T === "suit" ? 50 : 56);
        x.lineTo(24 + s * (T === "suit" ? 3 : 4.8), 27);
        x.closePath();
        x.fill();
      }
      if (T === "suit") {
        const tie = close(top, "#720000") ? "#1c1c1e" : "#720000";
        x.fillStyle = tie;
        x.beginPath();
        x.moveTo(22.8, 28.5);
        x.lineTo(25.2, 28.5);
        x.lineTo(26.4, 42);
        x.lineTo(24, 46);
        x.lineTo(21.6, 42);
        x.closePath();
        x.fill();
        dot(x, 24, 55, 1.1, shade(top, -0.4));
        dot(x, 24, 61, 1.1, shade(top, -0.4));
      } else {
        dot(x, 18.6, 58, 1.1, shade(top, -0.45));
      }
      // breast pocket square
      x.fillStyle = "#f7e5d0";
      x.beginPath();
      x.moveTo(29, 41);
      x.lineTo(31, 38.6);
      x.lineTo(32.4, 40.4);
      x.lineTo(33.4, 38.8);
      x.lineTo(34, 41);
      x.closePath();
      x.fill();
      line(x, [28.5, 41.2, 34.4, 41.2], shade(top, -0.4), 1);
    } else {
      line(x, [24, 52, 24, 70], "rgba(12,12,12,0.25)", 1);
      line(x, [13, 30, 35, 30], shade(top, -0.18), 2.2);
    }
  }
  if (T === "tuxedo") {
    if (front) {
      // satin shawl lapels meeting at one button
      const satin = lum(top) < 60 ? "#0c0c0c" : shade(top, -0.3);
      for (const sd of [-1, 1]) {
        const lg = x.createLinearGradient(24 + sd * 3, 0, 24 + sd * 10, 0);
        lg.addColorStop(0, shade(satin, 0.05));
        lg.addColorStop(0.5, shade(satin, 0.28));
        lg.addColorStop(1, satin);
        x.fillStyle = lg;
        x.beginPath();
        x.moveTo(24 + sd * 4.4, 27);
        x.quadraticCurveTo(24 + sd * 11.4, 30, 24 + sd * 8.6, 40);
        x.quadraticCurveTo(24 + sd * 5.6, 48, 24 + sd * 0.4, 53.4);
        x.lineTo(24 + sd * 1.6, 50.6);
        x.quadraticCurveTo(24 + sd * 5.6, 40, 24 + sd * 2.8, 27);
        x.closePath();
        x.fill();
      }
      x.globalAlpha = 0.35;
      line(x, [31.4, 30.4, 32, 36], "#ffffff", 0.6);
      x.globalAlpha = 1;
      dot(x, 24, 55, 1.2, satin);
      // black bow tie
      x.fillStyle = "#111111";
      x.beginPath();
      x.moveTo(24, 28.6);
      x.lineTo(19.4, 26.6);
      x.lineTo(19.4, 30.8);
      x.closePath();
      x.moveTo(24, 28.6);
      x.lineTo(28.6, 26.6);
      x.lineTo(28.6, 30.8);
      x.closePath();
      x.fill();
      dot(x, 24, 28.6, 1.3, "#2a2a2a");
      // white pocket square
      x.fillStyle = "#fbfaf4";
      x.beginPath();
      x.moveTo(29.2, 41);
      x.lineTo(30.6, 38.6);
      x.lineTo(32, 40);
      x.lineTo(33.4, 38.6);
      x.lineTo(34, 41);
      x.closePath();
      x.fill();
      line(x, [28.6, 41.2, 34.4, 41.2], shade(top, -0.4), 1);
    } else {
      line(x, [24, 52, 24, 70], "rgba(12,12,12,0.25)", 1);
      line(x, [13, 30, 35, 30], lum(top) < 60 ? "#0c0c0c" : shade(top, -0.3), 2.2);
    }
  }
  if (T === "mermaid") {
    // one strap over the left shoulder
    const sg2 = x.createLinearGradient(14, 0, 20, 0);
    sg2.addColorStop(0, shade(top, 0.08));
    sg2.addColorStop(1, shade(top, -0.2));
    x.fillStyle = sg2;
    x.beginPath();
    if (front) {
      x.moveTo(13.2, 36);
      x.quadraticCurveTo(13, 30, 15.4, 27.6);
      x.lineTo(19, 27.2);
      x.quadraticCurveTo(17, 31, 18.6, 33.4);
    } else {
      x.moveTo(34.8, 36);
      x.quadraticCurveTo(35, 30, 32.6, 27.6);
      x.lineTo(29, 27.2);
      x.quadraticCurveTo(31, 31, 29.4, 33.4);
    }
    x.closePath();
    x.fill();
  }
  if (T === "sequin") {
    for (const sd of [-1, 1]) line(x, [24 + sd * 6, 33, 24 + sd * 5.2, 27.4], shade(top, -0.15), 0.9);
  }
  if (T === "gown") {
    // a jewelled band at the waist
    line(x, [13.4, 54, 34.6, 54], shade(top, -0.3), 2.2);
    if (front) {
      dot(x, 24, 54, 1.9, "#e8e3d6");
      for (const dx of [-2.6, 2.6]) dot(x, 24 + dx, 54, 0.8, "#e8e3d6");
    }
  }
  if (T === "hoodie") {
    if (front) {
      x.fillStyle = shade(top, -0.2);
      x.beginPath();
      x.moveTo(15, 28);
      x.quadraticCurveTo(24, 36, 33, 28);
      x.quadraticCurveTo(24, 31, 15, 28);
      x.fill();
      line(x, [21, 31, 20.4, 42], ink, 1.3);
      line(x, [27, 31, 27.6, 42], ink, 1.3);
      dot(x, 20.4, 42.5, 1, ink);
      dot(x, 27.6, 42.5, 1, ink);
      x.fillStyle = shade(top, -0.28);
      rr(x, 15.5, 51, 17, 9.5, 3.5);
      x.fill();
    } else {
      x.fillStyle = shade(top, -0.16);
      x.beginPath();
      x.ellipse(24, 34, 10.5, 7.5, 0, 0, TAU);
      x.fill();
      x.strokeStyle = shade(top, -0.32);
      x.lineWidth = 1;
      x.stroke();
    }
    line(x, [11.5, 65.6, 36.5, 65.6], shade(top, -0.32), 2.4);
  }
  if (T === "kaftan") {
    x.strokeStyle = GOLD;
    x.lineWidth = 2;
    x.beginPath();
    if (front) {
      x.moveTo(24, 28);
      x.lineTo(24, 99);
    }
    x.moveTo(9.5, 97);
    x.lineTo(38.5, 97);
    x.moveTo(17, 28);
    x.quadraticCurveTo(24, 33, 31, 28);
    x.stroke();
    for (let yy = 40; yy < 95; yy += 11) {
      dot(x, front ? 19.5 : 24, yy, 1.5, GOLD);
      if (front) dot(x, 28.5, yy, 1.5, GOLD);
    }
    x.fillStyle = shade(top, -0.3);
    x.fillRect(11, 60, 26, 3.5);
    dot(x, 24, 61.8, 2.1, GOLD);
  }
  if (T === "jersey") {
    x.fillStyle = ink;
    x.fillRect(10.5, 36, 27, 2.4);
    x.textAlign = "center";
    x.textBaseline = "middle";
    if (!front) {
      x.font = "800 15px Montserrat, system-ui, sans-serif";
      x.fillText(badge || "27", 24, 52);
    } else {
      x.font = "800 7px Montserrat, system-ui, sans-serif";
      x.fillText(badge || "27", 30.5, 45);
      line(x, [18, 27.4, 24, 31.5, 30, 27.4], ink, 1.6);
    }
  }
  if (T === "tee") {
    line(x, [18.5, 27.5, 24, 30.6, 29.5, 27.5], shade(top, -0.32), 1.6);
    if (front) {
      // a small tulip print
      const cx = 24, cy = 44;
      x.fillStyle = ink;
      x.beginPath();
      x.moveTo(cx - 4, cy - 3);
      x.lineTo(cx - 2.4, cy + 2.4);
      x.lineTo(cx + 2.4, cy + 2.4);
      x.lineTo(cx + 4, cy - 3);
      x.lineTo(cx + 1.6, cy - 0.8);
      x.lineTo(cx, cy - 4.2);
      x.lineTo(cx - 1.6, cy - 0.8);
      x.closePath();
      x.fill();
      line(x, [cx, cy + 2.4, cx, cy + 6], ink, 1.2);
    }
  }
  if (T === "dress") {
    line(x, [13, 54, 35, 54], shade(top, -0.35), 2.2);
    if (front) {
      dot(x, 24, 54, 1.8, GOLD);
      x.fillStyle = shade(top, -0.14);
      x.beginPath();
      x.moveTo(17, 27.5);
      x.quadraticCurveTo(24, 36, 31, 27.5);
      x.fill();
    }
    for (const px of [17, 24, 31]) line(x, [px, 60, px + (px - 24) * 0.45, 88], shade(top, -0.3), 0.8);
  }
  if (T === "shirt" || T === "polo") {
    if (front) {
      x.fillStyle = shade(top, 0.22);
      for (const s of [-1, 1]) {
        x.beginPath();
        x.moveTo(24, 30);
        x.lineTo(24 + s * 7, 26.4);
        x.lineTo(24 + s * 6, 32.5);
        x.closePath();
        x.fill();
        x.strokeStyle = shade(top, -0.3);
        x.lineWidth = 0.8;
        x.stroke();
      }
      const end = T === "shirt" ? 68 : 40;
      line(x, [24, 31, 24, end], shade(top, -0.28), 0.9);
      for (let yy = 35; yy < end - 2; yy += T === "shirt" ? 7 : 4) dot(x, 25.4, yy, 0.8, shade(top, -0.45));
      if (T === "shirt") {
        x.strokeStyle = shade(top, -0.3);
        x.lineWidth = 0.9;
        x.strokeRect(28, 37, 5, 5);
      } else {
        dot(x, 30, 42, 1.4, "#720000");
      }
    } else {
      line(x, [16, 28, 32, 28], shade(top, 0.22), 2.4);
    }
    if (T === "polo") line(x, [11.5, 66.5, 36.5, 66.5], shade(top, -0.3), 1.6);
  }
  if (T === "sweater") {
    const band = light(top) ? "#720000" : "#f7e5d0";
    x.strokeStyle = band;
    x.lineWidth = 1.5;
    x.beginPath();
    for (let px = 11; px <= 37; px += 4) x[px === 11 ? "moveTo" : "lineTo"](px, (px - 11) % 8 === 0 ? 41 : 44.5);
    x.stroke();
    x.beginPath();
    for (let px = 11; px <= 37; px += 4) x[px === 11 ? "moveTo" : "lineTo"](px, (px - 11) % 8 === 0 ? 47.5 : 44);
    x.stroke();
    x.fillStyle = shade(top, -0.26);
    x.fillRect(11, 63.5, 26, 4.5);
    x.strokeStyle = shade(top, -0.4);
    x.lineWidth = 0.6;
    for (let px = 12.5; px < 37; px += 2.2) line(x, [px, 64, px, 67.6], shade(top, -0.4), 0.6);
    x.fillStyle = shade(top, -0.2);
    x.beginPath();
    x.moveTo(17.5, 27);
    x.quadraticCurveTo(24, 33, 30.5, 27);
    x.lineTo(28.5, 27);
    x.quadraticCurveTo(24, 30.5, 19.5, 27);
    x.fill();
  }
  if (T === "bomber") {
    x.fillStyle = shade(top, -0.3);
    x.fillRect(11, 63, 26, 5);
    line(x, [17, 27.6, 24, 30.4, 31, 27.6], shade(top, -0.34), 3);
    if (front) {
      line(x, [24, 30, 24, 66], "#c9c3b5", 1.1);
      dot(x, 24, 33, 1.3, "#c9c3b5");
      line(x, [14.5, 46, 17.5, 54], shade(top, -0.35), 1.1);
      line(x, [33.5, 46, 30.5, 54], shade(top, -0.35), 1.1);
      // a small badge patch
      dot(x, 30, 37, 2.6, "#f7e5d0");
      dot(x, 30, 37, 1.3, "#720000");
    }
  }
  if (T === "cepken") {
    if (front) {
      // vest edges with gold embroidery
      for (const s of [-1, 1]) {
        x.strokeStyle = GOLD;
        x.lineWidth = 1.3;
        x.beginPath();
        x.moveTo(24 + s * 5, 27);
        x.lineTo(24 + s * 5, 66);
        x.stroke();
        x.lineWidth = 0.9;
        for (const yy of [34, 44, 54]) {
          x.beginPath();
          x.arc(24 + s * 10, yy, 2.6, 0, Math.PI * 1.6);
          x.stroke();
        }
      }
      for (let yy = 32; yy < 66; yy += 5) dot(x, 24, yy, 0.7, "rgba(12,12,12,0.45)");
      x.fillStyle = shade(top, -0.3);
      x.fillRect(19, 60, 10, 4);
    } else {
      x.strokeStyle = GOLD;
      x.lineWidth = 1;
      x.beginPath();
      x.arc(24, 46, 6, 0, TAU);
      x.moveTo(24 + 3, 46);
      x.arc(24, 46, 3, 0, TAU);
      x.stroke();
    }
    line(x, [11, 67, 37, 67], GOLD, 1.3);
  }
  if (T === "stripes") line(x, [16.5, 27.4, 31.5, 27.4], shade(top, -0.3), 1.4);
  if (T === "turtleneck") {
    const cg = x.createLinearGradient(19, 0, 29, 0);
    cg.addColorStop(0, shade(top, 0.06));
    cg.addColorStop(1, shade(top, -0.26));
    x.fillStyle = cg;
    rr(x, 19.2, 20.6, 9.6, 8.4, 3);
    x.fill();
    x.globalAlpha = 0.35;
    for (let px = 20.4; px < 28.4; px += 1.6) line(x, [px, 21.4, px, 28.4], shade(top, -0.4), 0.5);
    for (let px = 12; px < 36.5; px += 1.8) line(x, [px, 64.6, px, 67.6], shade(top, -0.4), 0.5);
    x.globalAlpha = 1;
  }
  if (T === "denim") {
    const dk = "#34527a";
    if (front) {
      for (const sd of [-1, 1]) {
        // open front edge, chest pocket with flap and a button
        line(x, [24 + sd * 6, 27, 24 + sd * 4.6, 68], dk, 1.1);
        x.fillStyle = dk;
        rr(x, 24 + sd * 9.4 - 3, 36, 6, 2.4, 0.8);
        x.fill();
        line(x, [24 + sd * 9.4 - 3, 40.6, 24 + sd * 9.4 + 3, 40.6], "rgba(233,190,110,0.7)", 0.5);
        dot(x, 24 + sd * 9.4, 37.4, 0.7, "#c9a35c");
        line(x, [24 + sd * 4.6, 31, 24 + sd * 10.6, 27.6], dk, 1.4);
      }
    } else {
      line(x, [11, 44, 37, 44], "rgba(233,190,110,0.6)", 0.5);
      line(x, [18, 44, 17, 68], "rgba(233,190,110,0.5)", 0.5);
      line(x, [30, 44, 31, 68], "rgba(233,190,110,0.5)", 0.5);
    }
    x.fillStyle = dk;
    x.fillRect(11, 63.6, 26, 4.2);
    line(x, [11.4, 64, 36.6, 64], "rgba(233,190,110,0.6)", 0.5);
  }
  if (T === "leather") {
    if (front) {
      // asymmetric zip and wide lapels
      line(x, [27.6, 28, 21.6, 46, 22.4, 68], "#9a9a9a", 0.9);
      x.fillStyle = "#2c2626";
      x.beginPath();
      x.moveTo(18.6, 27);
      x.lineTo(13, 31);
      x.lineTo(17.4, 41);
      x.lineTo(21.6, 46);
      x.closePath();
      x.fill();
      x.beginPath();
      x.moveTo(29.4, 27);
      x.lineTo(35, 31);
      x.lineTo(31.6, 37);
      x.lineTo(27.6, 31);
      x.closePath();
      x.fill();
      line(x, [30, 48, 34, 47], "#9a9a9a", 0.7);
    }
    x.globalAlpha = 0.25;
    line(x, [14, 34, 15.4, 56], "#ffffff", 1.2);
    line(x, [33, 36, 32.4, 52], "#ffffff", 0.8);
    x.globalAlpha = 1;
    x.fillStyle = "#151212";
    x.fillRect(11, 64, 26, 4);
    dot(x, 13, 66, 0.7, "#9a9a9a");
  }
  if (T === "vest") {
    if (front) {
      x.fillStyle = shade(top, -0.04);
      for (const sd of [-1, 1]) {
        x.beginPath();
        x.moveTo(24 + sd * 3.6, 27);
        x.lineTo(24 + sd * 0.4, 46);
        x.lineTo(24 + sd * 0.4, 69);
        x.lineTo(24 + sd * 12.6, 66);
        x.lineTo(24 + sd * 12.6, 31);
        x.closePath();
        x.fill();
      }
      for (let yy = 49; yy < 66; yy += 5) dot(x, 25.2, yy, 0.8, shade(top, -0.45));
      line(x, [15, 52, 19, 51.6], shade(top, -0.4), 0.8);
      line(x, [29, 51.6, 33, 52], shade(top, -0.4), 0.8);
      // shirt collar
      x.fillStyle = "#fbfaf4";
      for (const sd of [-1, 1]) {
        x.beginPath();
        x.moveTo(24, 30);
        x.lineTo(24 + sd * 6, 26.4);
        x.lineTo(24 + sd * 5, 32);
        x.closePath();
        x.fill();
      }
    }
  }
  if (T === "coat") {
    if (front) {
      x.fillStyle = shade(top, -0.16);
      for (const sd of [-1, 1]) {
        x.beginPath();
        x.moveTo(24 + sd * 5, 27);
        x.lineTo(24 + sd * 11, 30.6);
        x.lineTo(24 + sd * 8, 38);
        x.lineTo(24 + sd * 9.6, 40.6);
        x.lineTo(24 + sd * 4.4, 48);
        x.lineTo(24 + sd * 4, 27);
        x.closePath();
        x.fill();
      }
      for (const yy of [52, 60]) for (const px of [20.4, 27.6]) dot(x, px, yy, 1, shade(top, -0.45));
      line(x, [24, 48, 24 + 1, 88], shade(top, -0.3), 0.7);
      line(x, [13.6, 66, 17.6, 65.6], shade(top, -0.35), 0.8);
      line(x, [30.4, 65.6, 34.4, 66], shade(top, -0.35), 0.8);
    } else {
      line(x, [24, 66, 24, 88], shade(top, -0.3), 0.7);
    }
    // belt
    x.fillStyle = shade(top, -0.22);
    x.fillRect(10.6, 58.4, 26.8, 3.2);
    if (front) {
      x.strokeStyle = GOLD;
      x.lineWidth = 0.6;
      x.strokeRect(22.6, 58.2, 2.8, 3.6);
    }
  }
}

// ---- extras worn on the body --------------------------------------------
function drawExtra(x, look, front, top) {
  const E = look.extra;
  if (E === "none") return;
  if (E === "lanyard") {
    const strap = close(top, "#720000") ? "#f7e5d0" : "#720000";
    if (front) {
      line(x, [18, 27.5, 22.4, 44, 24, 46, 25.6, 44, 30, 27.5], strap, 1.8);
      x.fillStyle = "#fbfaf4";
      rr(x, 19.8, 45, 8.4, 11, 1.4);
      x.fill();
      x.strokeStyle = "rgba(12,12,12,0.3)";
      x.lineWidth = 0.6;
      x.stroke();
      x.fillStyle = "#720000";
      x.fillRect(19.8, 45, 8.4, 3);
      dot(x, 24, 51.5, 1.6, "#c9b79c");
      line(x, [21.5, 54.4, 26.5, 54.4], "#9a9a9a", 0.7);
    } else {
      line(x, [17, 27.5, 24, 30, 31, 27.5], strap, 1.8);
    }
  }
  if ((E === "tie" && look.top !== "suit" && look.top !== "tuxedo") || E === "bowtie") {
    if (!front) return;
    const c = close(top, "#720000") ? "#1c1c1e" : "#720000";
    x.fillStyle = c;
    if (E === "tie") {
      x.beginPath();
      x.moveTo(22.6, 28);
      x.lineTo(25.4, 28);
      x.lineTo(26.6, 48);
      x.lineTo(24, 52);
      x.lineTo(21.4, 48);
      x.closePath();
      x.fill();
      line(x, [22.4, 32, 25.6, 36], "rgba(251,250,244,0.3)", 1);
      line(x, [22, 40, 26, 44], "rgba(251,250,244,0.3)", 1);
    } else {
      x.beginPath();
      x.moveTo(24, 29.5);
      x.lineTo(18.5, 26.8);
      x.lineTo(18.5, 32.2);
      x.closePath();
      x.moveTo(24, 29.5);
      x.lineTo(29.5, 26.8);
      x.lineTo(29.5, 32.2);
      x.closePath();
      x.fill();
      dot(x, 24, 29.5, 1.6, shade(c, -0.3));
    }
  }
  if (E === "scarf") {
    const c = close(top, "#720000") ? "#f7e5d0" : "#720000";
    const stripe = c === "#720000" ? "#f7e5d0" : "#720000";
    x.fillStyle = c;
    rr(x, 15, 24.5, 18, 6.5, 3.2);
    x.fill();
    if (front) {
      x.save();
      x.translate(28, 29);
      x.rotate(0.12);
      x.fillStyle = c;
      x.fillRect(-3, 0, 6, 20);
      x.fillStyle = stripe;
      x.fillRect(-3, 13, 6, 1.6);
      x.fillRect(-3, 16, 6, 1.6);
      line(x, [-2.4, 20, -2.4, 22.5, 0, 20, 0, 22.5, 2.4, 20, 2.4, 22.5], c, 0.9);
      x.restore();
    }
    line(x, [16, 27.4, 32, 27.4], stripe, 1);
  }
  if (E === "necklace" && front) {
    x.strokeStyle = GOLD;
    x.lineWidth = 0.9;
    x.beginPath();
    x.moveTo(18.5, 27.5);
    x.quadraticCurveTo(24, 38, 29.5, 27.5);
    x.stroke();
    dot(x, 24, 33.6, 1.9, GOLD);
    dot(x, 24, 33.6, 0.9, "#b01c1c");
  }
  if (E === "pearls") {
    // a double strand of pearls
    if (front) {
      for (const [dip, n] of [[34.6, 11], [38.6, 13]]) {
        for (let i = 0; i <= n; i++) {
          const t = i / n, u = 1 - t;
          const px = u * u * 18.4 + 2 * u * t * 24 + t * t * 29.6;
          const py = (u * u + t * t) * 27.4 + 2 * u * t * (2 * dip - 27.4);
          dot(x, px + 0.15, py + 0.2, 0.78, "rgba(80,60,40,0.25)");
          dot(x, px, py, 0.72, "#f4efe4");
          dot(x, px - 0.22, py - 0.24, 0.26, "#ffffff");
        }
      }
    } else {
      line(x, [18, 27.6, 24, 29, 30, 27.6], "#f4efe4", 1.2);
    }
  }
  if (E === "rose" && front) {
    // a red rose pinned on the left of the chest
    const cx = 30.6, cy = 37;
    x.fillStyle = "#127c74";
    x.beginPath();
    x.ellipse(cx + 2.2, cy + 2.4, 1.8, 0.8, 0.7, 0, TAU);
    x.fill();
    dot(x, cx, cy, 2.5, "#8f1010");
    dot(x, cx - 0.3, cy - 0.3, 1.8, "#b01c1c");
    x.strokeStyle = "#5e0606";
    x.lineWidth = 0.4;
    x.beginPath();
    x.arc(cx, cy, 1.2, 0.2, Math.PI * 1.6);
    x.stroke();
    x.beginPath();
    x.arc(cx - 0.2, cy - 0.2, 0.5, Math.PI, Math.PI * 2.6);
    x.stroke();
  }
  if (E === "nazar" && front) {
    // the blue evil-eye bead, pinned on the chest
    dot(x, 16.5, 38, 3.6, "#1c4fa0");
    dot(x, 16.5, 38, 2.5, "#fbfaf4");
    dot(x, 16.5, 38, 1.6, "#5fb2e6");
    dot(x, 16.5, 38, 0.8, "#0c0c0c");
  }
  if (E === "backpack") {
    const c = close(top, "#1f3a5f") ? "#720000" : "#1f3a5f";
    if (front) {
      // just the straps over both shoulders
      for (const sx of [16.4, 31.6]) {
        x.fillStyle = shade(c, -0.1);
        rr(x, sx - 1.4, 27.4, 2.8, 22, 1.2);
        x.fill();
        x.fillStyle = "#9a9a9a";
        x.fillRect(sx - 1.2, 42, 2.4, 1);
      }
    } else {
      const g = x.createLinearGradient(13, 0, 35, 0);
      g.addColorStop(0, shade(c, 0.12));
      g.addColorStop(1, shade(c, -0.2));
      x.fillStyle = g;
      rr(x, 13.6, 31, 20.8, 25, 5);
      x.fill();
      x.fillStyle = shade(c, -0.15);
      rr(x, 16, 44, 16, 10, 3);
      x.fill();
      line(x, [17, 44.6, 31, 44.6], "#9a9a9a", 0.6);
      x.fillStyle = shade(c, -0.3);
      rr(x, 20, 28.6, 8, 3, 1.4);
      x.fill();
    }
  }
  if (E === "camera") {
    if (front) {
      line(x, [17.4, 27.6, 21.4, 42, 26.6, 42, 30.6, 27.6], "#1c1c1e", 1.1);
      x.fillStyle = "#2a2a2c";
      rr(x, 18.4, 41, 11.2, 7.4, 1.6);
      x.fill();
      x.fillStyle = "#4a4a4c";
      x.fillRect(18.4, 41, 11.2, 1.6);
      dot(x, 24, 45, 2.8, "#1c1c1e");
      dot(x, 24, 45, 1.9, "#3d5a78");
      dot(x, 23.3, 44.3, 0.6, "rgba(255,255,255,0.6)");
      dot(x, 27.8, 42.6, 0.6, "#b01c1c");
    } else {
      line(x, [17, 27.5, 24, 30, 31, 27.5], "#1c1c1e", 1.1);
    }
  }
  if (E === "bag") {
    const strap = "#6b4226";
    if (front) {
      line(x, [13.5, 28, 33, 62], strap, 1.8);
      x.fillStyle = "#8a5a2b";
      rr(x, 29, 58, 11, 9, 2);
      x.fill();
      x.fillStyle = "#6b4226";
      rr(x, 29, 58, 11, 4, 2);
      x.fill();
      dot(x, 34.5, 62, 0.9, GOLD);
    } else {
      line(x, [34.5, 28, 15, 62], strap, 1.8);
    }
  }
}

// ---- face -----------------------------------------------------------------
function drawFace(x, look) {
  const O = LOOK_OPTIONS;
  const skin = O.skin[look.skin];
  const hair = O.hc[look.hc];
  const dark = lum(skin) < 110;
  const F = look.face;
  const lip = dark ? "#6e3a33" : lum(skin) < 170 ? "#a5584b" : "#c46e66";
  // cheek and jaw shading
  x.fillStyle = dark ? "rgba(190,90,90,0.18)" : "rgba(222,110,100,0.2)";
  x.beginPath();
  x.ellipse(17.4, 20.6, 2.8, 1.8, 0, 0, TAU);
  x.ellipse(30.6, 20.6, 2.8, 1.8, 0, 0, TAU);
  x.fill();
  // brows: thicker at the inner end
  if (look.acc !== "glasses") {
    const brow = look.hair === "none" || look.hair === "buzz" ? shade(hair, 0.1) : shade(hair, -0.05);
    x.fillStyle = brow;
    for (const s of [-1, 1]) {
      x.beginPath();
      x.moveTo(24 + s * 1.6, 13.4);
      x.quadraticCurveTo(24 + s * 4.4, 11.2, 24 + s * 7.4, 12.8);
      x.quadraticCurveTo(24 + s * 4.4, 12.3, 24 + s * 1.7, 14.4);
      x.closePath();
      x.fill();
    }
  }
  // eyes: white, iris, pupil, lid and a catch light
  const iris = O.eye[look.eye] || "#4a2e1c";
  const eye = (cx, wink) => {
    if (wink || F === "calm") {
      x.strokeStyle = "#2a1a14";
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(cx - 2.4, 16.4);
      x.quadraticCurveTo(cx, wink ? 18 : 17.6, cx + 2.4, 16.4);
      x.stroke();
      return;
    }
    x.save();
    x.beginPath();
    x.moveTo(cx - 2.8, 16.6);
    x.quadraticCurveTo(cx, 14.2, cx + 2.8, 16.6);
    x.quadraticCurveTo(cx, 18.6, cx - 2.8, 16.6);
    x.closePath();
    x.fillStyle = "#f7f3ec";
    x.fill();
    x.clip();
    dot(x, cx, 16.4, 1.55, iris);
    dot(x, cx, 16.4, 0.75, "#0c0c0c");
    dot(x, cx + 0.6, 15.8, 0.42, "#ffffff");
    x.restore();
    x.strokeStyle = "#2a1a14";
    x.lineWidth = 0.9;
    x.beginPath();
    x.moveTo(cx - 3, 16.7);
    x.quadraticCurveTo(cx, 13.9, cx + 3, 16.5);
    x.stroke();
    x.strokeStyle = shade(skin, -0.2);
    x.lineWidth = 0.5;
    x.beginPath();
    x.moveTo(cx - 2.2, 18.1);
    x.quadraticCurveTo(cx, 18.9, cx + 2.2, 18.1);
    x.stroke();
  };
  eye(19.6, false);
  eye(28.4, F === "wink");
  // nose: a shaded side, a soft tip and nostrils
  x.strokeStyle = shade(skin, -0.22);
  x.lineWidth = 0.8;
  x.beginPath();
  x.moveTo(23, 16.4);
  x.quadraticCurveTo(22.2, 19.4, 22.4, 20.8);
  x.stroke();
  x.strokeStyle = shade(skin, -0.32);
  x.beginPath();
  x.moveTo(22, 21);
  x.quadraticCurveTo(24, 22.2, 26, 21);
  x.stroke();
  dot(x, 24.4, 20.2, 0.7, "rgba(255,255,255,0.28)");
  // mouth
  if (F === "grin") {
    x.fillStyle = "#4a1414";
    x.beginPath();
    x.moveTo(20.4, 23.2);
    x.quadraticCurveTo(24, 22.6, 27.6, 23.2);
    x.quadraticCurveTo(24, 28, 20.4, 23.2);
    x.closePath();
    x.fill();
    x.save();
    x.clip();
    x.fillStyle = "#fbfaf4";
    x.fillRect(20, 22.8, 8, 1.5);
    x.fillStyle = "#c0505a";
    x.beginPath();
    x.ellipse(24, 26.6, 2.4, 1.2, 0, 0, TAU);
    x.fill();
    x.restore();
  } else {
    const smile = F === "calm" ? 0.3 : 1.2;
    x.fillStyle = shade(lip, -0.05);
    x.beginPath();
    x.moveTo(20.8, 23.4 - smile * 0.5);
    x.quadraticCurveTo(22.6, 22.4, 24, 23);
    x.quadraticCurveTo(25.4, 22.4, 27.2, 23.4 - smile * 0.5);
    x.quadraticCurveTo(24, 23.6 + smile * 0.6, 20.8, 23.4 - smile * 0.5);
    x.fill();
    x.fillStyle = lip;
    x.beginPath();
    x.moveTo(21.4, 23.4 - smile * 0.3);
    x.quadraticCurveTo(24, 23.6 + smile * 0.6, 26.6, 23.4 - smile * 0.3);
    x.quadraticCurveTo(24, 26 + smile * 0.2, 21.4, 23.4 - smile * 0.3);
    x.fill();
    dot(x, 24.6, 24.6, 0.5, "rgba(255,255,255,0.3)");
  }
  // facial hair
  const B = look.beard;
  if (B === "none" || look.acc === "hijab") return;
  if (B === "stubble") {
    x.fillStyle = hair;
    x.globalAlpha = 0.22;
    x.beginPath();
    x.moveTo(14, 18);
    x.quadraticCurveTo(15, 27.5, 24, 27.6);
    x.quadraticCurveTo(33, 27.5, 34, 18);
    x.quadraticCurveTo(31, 24, 24, 24.4);
    x.quadraticCurveTo(17, 24, 14, 18);
    x.fill();
    x.globalAlpha = 1;
  } else if (B === "short") {
    // close-trimmed boxed beard
    x.fillStyle = hair;
    x.globalAlpha = 0.85;
    x.beginPath();
    x.moveTo(13.6, 17);
    x.quadraticCurveTo(14, 28.4, 24, 28.6);
    x.quadraticCurveTo(34, 28.4, 34.4, 17);
    x.lineTo(33, 17);
    x.quadraticCurveTo(32, 22.6, 28.4, 23.4);
    x.quadraticCurveTo(24, 22.2, 19.6, 23.4);
    x.quadraticCurveTo(16, 22.6, 15, 17);
    x.closePath();
    x.fill();
    x.globalAlpha = 1;
  } else if (B === "long") {
    x.fillStyle = hair;
    x.beginPath();
    x.moveTo(13.4, 16);
    x.quadraticCurveTo(13, 28, 18, 31.6);
    x.quadraticCurveTo(24, 37, 30, 31.6);
    x.quadraticCurveTo(35, 28, 34.6, 16);
    x.lineTo(32.6, 16);
    x.quadraticCurveTo(31.6, 21, 28.6, 21.6);
    x.quadraticCurveTo(24, 20, 19.4, 21.6);
    x.quadraticCurveTo(16.4, 21, 15.4, 16);
    x.closePath();
    x.fill();
    x.strokeStyle = shade(hair, -0.35);
    x.lineWidth = 0.45;
    x.beginPath();
    for (const bx of [20, 24, 28]) {
      x.moveTo(bx, 26);
      x.quadraticCurveTo(bx + (bx - 24) * 0.1, 30, bx + (24 - bx) * 0.2, 33);
    }
    x.stroke();
    x.fillStyle = "#5a1a1a";
    x.beginPath();
    x.ellipse(24, 23, 2.2, 1, 0, 0, TAU);
    x.fill();
  } else if (B === "full") {
    x.fillStyle = hair;
    x.beginPath();
    x.moveTo(13.4, 16);
    x.quadraticCurveTo(13.6, 29.5, 24, 29.6);
    x.quadraticCurveTo(34.4, 29.5, 34.6, 16);
    x.lineTo(32.6, 16);
    x.quadraticCurveTo(31.6, 21, 28.6, 21.6);
    x.quadraticCurveTo(24, 20, 19.4, 21.6);
    x.quadraticCurveTo(16.4, 21, 15.4, 16);
    x.closePath();
    x.fill();
    x.fillStyle = "#5a1a1a";
    x.beginPath();
    x.ellipse(24, 23, 2.2, 1, 0, 0, TAU);
    x.fill();
  }
  if (B === "mustache" || B === "goatee" || B === "long") {
    x.fillStyle = hair;
    x.beginPath();
    x.moveTo(24, 20.6);
    x.quadraticCurveTo(20.5, 19.6, 18.6, 22.6);
    x.quadraticCurveTo(21.5, 21.8, 24, 22);
    x.quadraticCurveTo(26.5, 21.8, 29.4, 22.6);
    x.quadraticCurveTo(27.5, 19.6, 24, 20.6);
    x.fill();
  }
  if (B === "goatee") {
    x.fillStyle = hair;
    x.beginPath();
    x.moveTo(21.6, 24.4);
    x.quadraticCurveTo(24, 30.5, 26.4, 24.4);
    x.quadraticCurveTo(24, 25.4, 21.6, 24.4);
    x.fill();
  }
}

// ---- hair -----------------------------------------------------------------
function hairBack(x, look, front) {
  const hair = LOOK_OPTIONS.hc[look.hc];
  const H = look.hair;
  if (CURLS.includes(H)) {
    hairCurls(x, look, front, false);
    return;
  }
  const paint = hairPaint(x, shade(hair, -0.1), 2, 42);
  x.fillStyle = paint;
  if (H === "long" || H === "wavy") {
    x.beginPath();
    x.moveTo(16, 7.6);
    x.quadraticCurveTo(13.2, 9.6, 12.8, 14);
    if (H === "wavy") {
      x.bezierCurveTo(9, 22, 14, 26, 10.5, 33);
      x.quadraticCurveTo(12, 40, 17, 39);
      x.lineTo(31, 39);
      x.quadraticCurveTo(36, 40, 37.5, 33);
      x.bezierCurveTo(34, 26, 39, 22, 35.4, 14);
    } else {
      x.quadraticCurveTo(11, 38, 17, 38.5);
      x.lineTo(31, 38.5);
      x.quadraticCurveTo(37, 38, 35.4, 14);
    }
    x.closePath();
    x.fill();
  }
  if (H === "flow") {
    // swept-back medium length: ends flick out at the nape
    x.beginPath();
    x.moveTo(12.4, 11);
    x.quadraticCurveTo(10.8, 18, 10.8, 23.4);
    x.quadraticCurveTo(13.2, 24.6, 15.4, 22.4);
    x.lineTo(32.6, 22.4);
    x.quadraticCurveTo(34.8, 24.6, 37.2, 23.4);
    x.quadraticCurveTo(37.2, 18, 35.6, 11);
    x.closePath();
    x.fill();
  }
  if (H === "bob") {
    // chin-length, rounded and full at the ends
    x.beginPath();
    x.moveTo(13, 11);
    x.bezierCurveTo(9.6, 16, 9.6, 24, 11.2, 28.4);
    x.quadraticCurveTo(13.4, 30.6, 17, 29.4);
    x.lineTo(31, 29.4);
    x.quadraticCurveTo(34.6, 30.6, 36.8, 28.4);
    x.bezierCurveTo(38.4, 24, 38.4, 16, 35, 11);
    x.closePath();
    x.fill();
  }
  if (H === "locs") {
    x.beginPath();
    x.moveTo(13, 10);
    x.quadraticCurveTo(9.4, 24, 11.4, 37);
    x.lineTo(36.6, 37);
    x.quadraticCurveTo(38.6, 24, 35, 10);
    x.closePath();
    x.fill();
  }
  if (H === "afro") {
    x.beginPath();
    x.arc(24, 13, 15.5, 0, TAU);
    x.fill();
    for (let a = 0; a < TAU; a += TAU / 12) dot(x, 24 + Math.cos(a) * 15, 13 + Math.sin(a) * 15, 2.6, paint);
  }
  if (H === "ponytail" && front) {
    x.beginPath();
    x.ellipse(35.5, 22, 3.8, 8.5, -0.25, 0, TAU);
    x.fill();
  }
  if (H === "braids" && front) {
    for (const bx of [13.2, 34.8]) for (let yy = 20; yy <= 42; yy += 4.4) dot(x, bx + (bx < 24 ? 0.6 : -0.6) * ((yy - 20) / 10), yy, 2.6, shade(hair, (yy / 4.4) % 2 ? -0.12 : 0));
  }
}

function hairFront(x, look, front) {
  const hair = LOOK_OPTIONS.hc[look.hc];
  const H = look.hair;
  if (H === "none") return;
  if (CURLS.includes(H)) {
    hairCurls(x, look, front, true);
    return;
  }
  const paint = hairPaint(x, hair);
  x.fillStyle = paint;
  if (H === "buzz") {
    x.globalAlpha = 0.82;
    x.beginPath();
    if (front) {
      x.arc(24, 16, 11.3, Math.PI * 1.06, Math.PI * 1.94);
      x.quadraticCurveTo(24, 8.6, 13.6, 12.4);
    } else {
      x.arc(24, 16, 11.4, Math.PI * 0.95, Math.PI * 2.05);
      x.quadraticCurveTo(24, 22, 13, 18.2);
    }
    x.closePath();
    x.fill();
    x.globalAlpha = 1;
    hairTexture(x, look, front, hair);
    return;
  }
  if (H === "afro") {
    if (front) {
      x.beginPath();
      x.arc(24, 15, 11.6, Math.PI * 1.02, Math.PI * 1.98);
      x.quadraticCurveTo(24, 9.5, 12.4, 15);
      x.fill();
      hairTexture(x, look, front, hair);
    } else {
      x.beginPath();
      x.arc(24, 13, 15.5, 0, TAU);
      x.fill();
      for (let a = 0; a < TAU; a += TAU / 12) dot(x, 24 + Math.cos(a) * 15, 13 + Math.sin(a) * 15, 2.6, paint);
      hairTexture(x, look, front, hair);
    }
    return;
  }
  if (H === "flow" || H === "curtain") {
    hairFlowCurtain(x, look, front, hair);
    return;
  }
  if (["slick", "pixie", "bob", "locs", "manbun"].includes(H)) {
    hairExtra(x, look, front, hair, paint);
    return;
  }
  x.beginPath();
  if (front) {
    x.arc(24, 15, 11.5, Math.PI * 1.02, Math.PI * 1.98);
    if (H === "quiff") {
      x.quadraticCurveTo(33.4, 9.6, 28.4, 9.2);
      x.bezierCurveTo(24, 8.8, 19.6, 9.8, 16.8, 11);
      x.quadraticCurveTo(13.6, 12.4, 12.6, 15);
    } else {
      // side-swept fringe: one soft wave, a little longer on one side
      x.quadraticCurveTo(35, 12.2, 33.4, 12.6);
      x.bezierCurveTo(30.6, 9.6, 26, 9.4, 22.6, 11.6);
      x.bezierCurveTo(20, 13.2, 16.4, 13.4, 14.4, 12.6);
      x.quadraticCurveTo(12.8, 13.4, 12.6, 15);
    }
  } else {
    // tapered nape
    x.arc(24, 16, 11.6, Math.PI * 0.92, Math.PI * 2.08);
    x.bezierCurveTo(34.6, 21.4, 30, 22.6, 27, 23);
    x.quadraticCurveTo(24, 23.8, 21, 23);
    x.bezierCurveTo(18, 22.6, 13.4, 21.4, 12.6, 18);
  }
  x.closePath();
  x.fill();
  if (H === "quiff" && front) {
    // the lifted front, rounded, swept up and back
    x.beginPath();
    x.moveTo(14.2, 10);
    x.bezierCurveTo(13.4, 2, 21, -1.6, 28.6, 0.4);
    x.quadraticCurveTo(33.6, 1.8, 34.8, 7.4);
    x.quadraticCurveTo(29, 4.4, 23, 6.2);
    x.quadraticCurveTo(17.6, 7.8, 14.2, 10);
    x.closePath();
    x.fill();
  }
  if (H === "long" || H === "wavy") {
    if (front) {
      x.beginPath();
      x.moveTo(14.2, 8.6);
      x.quadraticCurveTo(11, 12, 11.8, 22);
      x.quadraticCurveTo(12, 31, 14.2, 35);
      x.quadraticCurveTo(15.6, 31, 15.4, 24);
      x.quadraticCurveTo(15, 17, 18.6, 12.4);
      x.moveTo(33.8, 8.6);
      x.quadraticCurveTo(37, 12, 36.2, 22);
      x.quadraticCurveTo(36, 31, 33.8, 35);
      x.quadraticCurveTo(32.4, 31, 32.6, 24);
      x.quadraticCurveTo(33, 17, 29.4, 12.4);
      x.fill();
    } else {
      x.beginPath();
      x.moveTo(12.6, 16);
      x.quadraticCurveTo(11.4, 38, 17, 38.5);
      x.lineTo(31, 38.5);
      x.quadraticCurveTo(36.6, 38, 35.4, 16);
      x.fill();
    }
  }
  if (H === "bun") dot(x, 24, 3.4, 5.2, paint);
  if (H === "curly") {
    for (const [cx, cy] of [[14.6, 8.4], [19.6, 4.6], [25.6, 3.8], [31.6, 7], [35, 12.8], [13, 13.4]]) dot(x, cx, cy, 4.1, paint);
    if (!front) for (const [cx, cy] of [[15, 19], [33, 19], [19, 22.5], [29, 22.5], [24, 23.4]]) dot(x, cx, cy, 3.6, paint);
  }
  if (H === "ponytail") {
    if (front) {
      dot(x, 35.4, 13.2, 2.2, "#720000");
    } else {
      dot(x, 24, 9.4, 2.4, "#720000");
      x.fillStyle = paint;
      x.beginPath();
      x.moveTo(21.4, 10);
      x.quadraticCurveTo(19.6, 26, 24, 36);
      x.quadraticCurveTo(28.4, 26, 26.6, 10);
      x.closePath();
      x.fill();
    }
  }
  if (H === "braids" && !front) {
    for (const bx of [20, 28]) for (let yy = 22; yy <= 44; yy += 4.4) dot(x, bx, yy, 2.6, shade(hair, (yy / 4.4) % 2 ? -0.12 : 0));
  }
  hairTexture(x, look, front, hair);
  hairShine(x, front);
}

// ---- curly styles --------------------------------------------------------
// Short coils, a high puff, a curly bob, a long curly mane and spiral
// ringlets. Each is a filled mass with round curl clusters on its edge;
// hairFinish then adds the small coil texture over it.
const CURLS = ["coily", "afropuff", "curlybob", "curlylong", "ringlets"];

// A spiral ringlet: stacked, slightly swinging loops that taper to the tip.
function ringlet(x, cx, y0, y1, r, hair, paint) {
  const n = Math.max(3, Math.round((y1 - y0) / (r * 0.95)));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const rr0 = r * (1 - 0.35 * t);
    const px = cx + Math.sin(i * 1.9) * 0.45, py = y0 + (y1 - y0) * t;
    x.fillStyle = paint;
    x.beginPath();
    x.ellipse(px, py, rr0, rr0 * 0.82, 0, 0, TAU);
    x.fill();
    x.save();
    x.globalAlpha = 0.55;
    x.strokeStyle = shade(hair, -0.45);
    x.lineWidth = 0.42;
    x.beginPath();
    x.ellipse(px, py, rr0 * 0.92, rr0 * 0.72, 0, Math.PI * (i % 2 ? 0.05 : 0.15), Math.PI * (i % 2 ? 0.85 : 0.95));
    x.stroke();
    x.globalAlpha = 0.4;
    x.strokeStyle = hairLight(hair, 0.4);
    x.lineWidth = 0.36;
    x.beginPath();
    x.ellipse(px - 0.2, py - 0.2, rr0 * 0.6, rr0 * 0.45, 0, Math.PI * 1.15, Math.PI * 1.7);
    x.stroke();
    x.restore();
  }
}

// A closed outline with a round curl on every point, so the edge is bumpy.
function curlCloud(x, pts, r, paint) {
  x.fillStyle = paint;
  x.beginPath();
  pts.forEach(([px, py], i) => x[i ? "lineTo" : "moveTo"](px, py));
  x.closePath();
  x.fill();
  for (const [px, py, k] of pts) {
    x.beginPath();
    x.arc(px, py, r * (k || 1), 0, TAU);
    x.fill();
  }
}

// Points around an ellipse (angles in turns of PI), flattened below maxY.
function ring(cx, cy, rx, ry, a0, a1, n, maxY = 99) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (a0 + ((a1 - a0) * i) / n);
    out.push([cx + Math.cos(a) * rx, Math.min(maxY, cy + Math.sin(a) * ry), 0.85 + ((i * 7) % 5) * 0.07]);
  }
  return out;
}

function hairCurls(x, look, front, isFront) {
  const H = look.hair;
  const hair = LOOK_OPTIONS.hc[look.hc];
  const paint = hairPaint(x, hair, 0, H === "curlylong" || H === "ringlets" ? 44 : 32);
  const backPaint = hairPaint(x, shade(hair, -0.12), 2, 44);
  // curls along the hairline, lower at the temples
  const fringe = (y0, r, from = 14, to = 34, step = 3.3) => {
    for (let px = from; px <= to + 0.01; px += step) {
      const k = (px - 24) / 11;
      dot(x, px, y0 + k * k * 3.6 + Math.sin(px * 1.7) * 0.4, r * (0.9 + Math.abs(Math.sin(px)) * 0.2), paint);
    }
  };
  const cap = (hairline) => {
    x.fillStyle = paint;
    x.beginPath();
    x.arc(24, 15, 11.7, Math.PI * 1.0, Math.PI * 2.0);
    x.quadraticCurveTo(34, hairline + 1.6, 24, hairline);
    x.quadraticCurveTo(14, hairline + 1.6, 12.3, 15);
    x.closePath();
    x.fill();
  };
  const backCap = () => {
    x.fillStyle = paint;
    x.beginPath();
    x.arc(24, 16, 11.7, Math.PI * 0.92, Math.PI * 2.08);
    x.bezierCurveTo(34.6, 21.4, 30, 22.8, 27, 23.2);
    x.quadraticCurveTo(24, 24, 21, 23.2);
    x.bezierCurveTo(18, 22.8, 13.4, 21.4, 12.6, 18);
    x.closePath();
    x.fill();
  };
  // the big mass of the bob / long mane, seen behind the head or from the back
  const mass = (p) => {
    if (H === "curlybob") {
      curlCloud(x, [...ring(24, 14.4, 14.2, 13.6, 0.98, 2.02, 12), [37.6, 26], [34, 29.6], [29, 30.6], [24, 30.8], [19, 30.6], [14, 29.6], [10.4, 26]], 3.3, p);
    } else {
      curlCloud(x, [...ring(24, 14, 14.6, 13.4, 0.98, 2.02, 12), [39.6, 22], [41, 28], [41.4, 34], [39.6, 39.6], [35, 42.6], [29.6, 43.6], [24, 44], [18.4, 43.6], [13, 42.6], [8.4, 39.6], [6.6, 34], [7, 28], [8.4, 22]], 3.5, p);
    }
  };

  if (H === "coily") {
    // short coils, a little higher on top, tapered at the sides
    if (!isFront) return;
    if (front) {
      cap(10);
      for (const [px, py, r] of ring(24, 14, 11.6, 10.8, 1.0, 2.0, 10)) dot(x, px, py, 2.9 * r, paint);
      for (const [px, py] of ring(24, 13, 6.6, 6.4, 1.1, 1.9, 5)) dot(x, px, py, 3, paint);
      fringe(9.8, 2, 15, 33, 3);
    } else {
      backCap();
      for (const [px, py, r] of ring(24, 15.6, 11.6, 11, 0.92, 2.08, 12)) dot(x, px, py, 2.7 * r, paint);
      for (const [px, py] of [[18, 12], [24, 9.6], [30, 12], [16, 18], [24, 16], [32, 18], [20, 21.4], [28, 21.4]]) dot(x, px, py, 2.9, paint);
    }
    return;
  }
  if (H === "afropuff") {
    // hair pulled up into one round puff, with a bordeaux tie
    if (!isFront) return;
    if (front) {
      x.fillStyle = paint;
      x.beginPath();
      x.arc(24, 15, 11.5, Math.PI * 1.02, Math.PI * 1.98);
      x.quadraticCurveTo(31, 8.6, 24, 8.4);
      x.quadraticCurveTo(17, 8.6, 12.6, 15);
      x.closePath();
      x.fill();
    } else {
      backCap();
    }
    curlCloud(x, ring(24, 1.8, 6.4, 5.6, 0, 2, 13), 2, paint);
    x.fillStyle = "#720000";
    x.beginPath();
    x.ellipse(24, 6.8, 4.6, 1.3, 0, 0, TAU);
    x.fill();
    // edges brushed up into the tie
    x.save();
    x.globalAlpha = 0.35;
    x.strokeStyle = shade(hair, -0.45);
    x.lineWidth = 0.34;
    x.beginPath();
    for (const sx of [-8, -5, -2, 2, 5, 8]) {
      x.moveTo(24 + sx * 1.2, front ? 11 : 20);
      x.quadraticCurveTo(24 + sx * 0.9, 9, 24 + sx * 0.4, 7.6);
    }
    x.stroke();
    x.restore();
    return;
  }
  if (H === "ringlets") {
    // long spiral curls with a soft middle part
    if (!isFront) {
      if (!front) return;
      x.fillStyle = backPaint;
      x.beginPath();
      x.moveTo(13, 10);
      x.quadraticCurveTo(9, 24, 10.4, 38);
      x.lineTo(37.6, 38);
      x.quadraticCurveTo(39, 24, 35, 10);
      x.closePath();
      x.fill();
      for (let i = 0; i < 10; i++) ringlet(x, 11.4 + i * 2.8, 16 + (i % 2) * 1.4, 37 + (i % 3) * 1.6, 2.1, shade(hair, -0.08), backPaint);
      return;
    }
    if (front) {
      x.fillStyle = paint;
      x.beginPath();
      x.arc(24, 15, 11.7, Math.PI * 1.0, Math.PI * 2.0);
      x.quadraticCurveTo(29, 9.4, 24, 10.6);
      x.quadraticCurveTo(19, 9.4, 12.3, 15);
      x.closePath();
      x.fill();
      for (const [px, py, r] of ring(24, 14.6, 11.8, 11, 1.0, 2.0, 10)) dot(x, px, py, 2.3 * r, paint);
      for (const sd of [-1, 1]) {
        ringlet(x, 24 + sd * 15, 15, 36, 2.2, hair, paint);
        ringlet(x, 24 + sd * 12.8, 13, 37.6, 2.3, hair, paint);
        ringlet(x, 24 + sd * 10.8, 11.6, 33, 2.2, hair, paint);
      }
    } else {
      backCap();
      x.fillStyle = paint;
      x.beginPath();
      x.moveTo(12.4, 16);
      x.quadraticCurveTo(10.6, 28, 12, 38);
      x.lineTo(36, 38);
      x.quadraticCurveTo(37.4, 28, 35.6, 16);
      x.closePath();
      x.fill();
      for (const [px, py, r] of ring(24, 15.6, 11.6, 11, 1.0, 2.0, 10)) dot(x, px, py, 2.3 * r, paint);
      for (let i = 0; i < 9; i++) ringlet(x, 12.8 + i * 2.8, 10 + Math.abs(i - 4) * 0.9, 38 + (i % 3) * 1.6, 2.3, hair, paint);
    }
    return;
  }
  // curly bob and long curly mane
  if (!isFront) {
    mass(front ? backPaint : paint);
    return;
  }
  if (!front) {
    mass(paint);
    return;
  }
  cap(11.2);
  for (const [px, py, r] of ring(24, 14.6, 12.2, 11.4, 1.0, 2.0, 10)) dot(x, px, py, 3.1 * r, paint);
  fringe(11.2, 2.4, 14.6, 33.4, 3.1);
  // curls falling down both sides of the face
  const long = H === "curlylong";
  for (const sd of [-1, 1]) {
    const col = long
      ? [[11.6, 13], [12.4, 17], [13.2, 21], [13.8, 25], [14.6, 29], [15.4, 33], [16, 37.4], [13.4, 39.6]]
      : [[11.8, 13.6], [12.6, 17.6], [13.2, 21.6], [13.4, 25.4], [11.2, 27.4]];
    for (const [dx, yy] of col) dot(x, 24 + sd * dx, yy, (long ? 3 : 3.1) * (0.92 + ((yy * 3) % 4) * 0.04), paint);
  }
}

// One loc: a tapered rope with a few twist marks.
function locRope(x, a, b, c, color) {
  limb(x, a, b, c, 2.7, 2.5, 1.9, color);
  x.save();
  x.strokeStyle = shade(color, -0.4);
  x.globalAlpha = 0.45;
  x.lineWidth = 0.35;
  x.beginPath();
  for (let t = 0.12; t < 0.95; t += 0.13) {
    const u = 1 - t;
    const px = u * u * a[0] + 2 * u * t * b[0] + t * t * c[0];
    const py = u * u * a[1] + 2 * u * t * b[1] + t * t * c[1];
    x.moveTo(px - 1, py - 0.5);
    x.lineTo(px + 1, py + 0.5);
  }
  x.stroke();
  x.restore();
}

// Slicked back, pixie, bob, locs and man bun.
function hairExtra(x, look, front, hair, paint) {
  const H = look.hair;
  const dk = shade(hair, -0.38);
  const lt = shade(hair, 0.3);
  const strands = (list, color, w, alpha) => {
    x.save();
    x.globalAlpha = alpha;
    x.strokeStyle = color;
    x.lineWidth = w;
    x.lineCap = "round";
    x.beginPath();
    for (const q of list) {
      x.moveTo(q[0], q[1]);
      x.quadraticCurveTo(q[2], q[3], q[4], q[5]);
    }
    x.stroke();
    x.restore();
  };
  x.fillStyle = paint;
  x.beginPath();
  if (!front) {
    // back of the head: smooth cap down to the nape
    x.arc(24, 16, 11.6, Math.PI * 0.92, Math.PI * 2.08);
    x.quadraticCurveTo(33, 22.4, 24, 23);
    x.quadraticCurveTo(15, 22.4, 12.6, 18);
    x.closePath();
    x.fill();
    if (H === "manbun") {
      x.fillStyle = paint;
      x.beginPath();
      x.arc(24, 6.4, 4.6, 0, TAU);
      x.fill();
      x.fillStyle = "#3a2a20";
      x.fillRect(21.4, 9.6, 5.2, 1.2);
      strands([[24, 1.8, 20.6, 6, 22, 10], [24, 1.8, 27.4, 6, 26, 10]], dk, 0.34, 0.38);
    }
    if (H === "slick" || H === "manbun") strands([[17, 6, 16, 14, 15.4, 21], [24, 5, 24, 14, 24, 22.4], [31, 6, 32, 14, 32.6, 21]], dk, 0.34, 0.38);
    if (H === "bob") {
      x.fillStyle = paint;
      x.beginPath();
      x.moveTo(12.4, 16);
      x.bezierCurveTo(10.6, 22, 11, 27, 12.6, 29);
      x.quadraticCurveTo(24, 31.4, 35.4, 29);
      x.bezierCurveTo(37, 27, 37.4, 22, 35.6, 16);
      x.closePath();
      x.fill();
      strands([[18, 8, 16, 18, 16, 29], [24, 7, 24, 18, 24, 30], [30, 8, 32, 18, 32, 29]], dk, 0.5, 0.35);
    }
    if (H === "locs") {
      for (let i = 0; i < 9; i++) {
        const lx = 13 + i * 2.75;
        const end = 35 + (i % 3) * 1.6;
        locRope(x, [lx, 12], [lx + Math.sin(i * 1.7) * 0.9, 24], [lx + (lx - 24) * 0.08, end], shade(hair, i % 2 ? -0.06 : 0.05));
      }
    }
    hairShine(x, false);
    return;
  }
  // front views
  x.arc(24, 15, 11.5, Math.PI * 1.02, Math.PI * 1.98);
  if (H === "slick" || H === "manbun") {
    // hairline high and smooth, combed straight back
    x.quadraticCurveTo(31, 8.4, 24, 8.2);
    x.quadraticCurveTo(17, 8.4, 12.6, 15);
  } else if (H === "pixie") {
    // short with a long side fringe over the brow
    x.quadraticCurveTo(34, 11, 30, 10.4);
    x.quadraticCurveTo(24, 10.6, 20, 14.6);
    x.quadraticCurveTo(16.6, 16.6, 14.2, 18.4);
    x.quadraticCurveTo(12.6, 17, 12.6, 15);
  } else if (H === "bob") {
    // straight fringe just above the brows
    x.lineTo(34.6, 13.2);
    x.quadraticCurveTo(24, 12, 13.4, 13.2);
  } else {
    // locs: hairline with a soft middle part
    x.quadraticCurveTo(29, 9.4, 24, 10.4);
    x.quadraticCurveTo(19, 9.4, 12.6, 15);
  }
  x.closePath();
  x.fill();
  if (H === "slick" || H === "manbun") {
    strands([[14.6, 12, 18, 6, 24, 5.2], [18, 9.4, 22, 5.6, 28, 5.2], [24, 8.6, 28, 5.6, 33, 9]], dk, 0.34, 0.38);
    strands([[16, 10, 19, 6.2, 24, 5.6]], lt, 0.4, 0.35);
    if (H === "manbun") {
      x.fillStyle = paint;
      x.beginPath();
      x.arc(24, 2.2, 4, 0, TAU);
      x.fill();
      strands([[21, 2, 24, -1, 27, 2]], dk, 0.34, 0.38);
    }
  }
  if (H === "pixie") {
    strands([[31, 7, 25, 9, 19.6, 14.4], [28, 5.4, 22, 8, 16.6, 16], [33, 10, 28, 10.6, 24, 12.6]], dk, 0.34, 0.38);
    strands([[30, 6.4, 24, 8, 19, 12.4]], lt, 0.4, 0.35);
  }
  if (H === "bob" || H === "locs") {
    // side panels framing the face
    for (const side of [-1, 1]) {
      const ox = 24 + side * 10.6;
      if (H === "locs") {
        for (const [dx, end] of [[9.6, 31], [11.4, 34], [13, 32]]) {
          locRope(x, [24 + side * (dx - 1), 10.5], [24 + side * (dx + 1.2), 20], [24 + side * dx, end], shade(hair, dx > 11 ? -0.1 : 0.04));
        }
        continue;
      }
      x.fillStyle = paint;
      x.beginPath();
      x.moveTo(24 + side * 9.6, 10);
      x.quadraticCurveTo(24 + side * 13.6, 14, 24 + side * 13.2, H === "bob" ? 25 : 30);
      x.quadraticCurveTo(24 + side * 12, H === "bob" ? 29.6 : 33, 24 + side * 9.6, H === "bob" ? 28.6 : 33);
      x.quadraticCurveTo(24 + side * 11, 20, ox - side * 0.4, 13);
      x.closePath();
      x.fill();
      if (H === "locs") {
        for (const dx of [0.8, 2.6]) {
          x.fillStyle = shade(hair, dx > 1 ? -0.12 : 0.02);
          rr(x, 24 + side * (10 + dx) - 1.1, 14, 2.2, 21 - dx * 2, 1.1);
          x.fill();
        }
      } else {
        strands([[24 + side * 10.4, 12, 24 + side * 12.4, 20, 24 + side * 11, 28]], dk, 0.34, 0.38);
      }
    }
    if (H === "bob") strands([[15, 13, 16, 9, 20, 7], [20, 12.6, 21, 8, 26, 6.4], [26, 12.4, 28, 8.6, 32, 9]], dk, 0.34, 0.38);
    else strands([[24, 10.4, 20, 7, 15, 11], [24, 10.4, 28, 7, 33, 11]], dk, 0.34, 0.38);
  }
  hairShine(x, true);
}

// Hair is painted on its own layer, then lit as one piece: fine strands
// combed from the crown, a soft glow where light hits and deeper ends.
// Drawing "source-atop" keeps all of it inside the hair.
let hairCanvas = null;
function hairLayer(x, look, front, isFront) {
  const H = look.hair;
  if (H === "none") return;
  const cv = x.canvas;
  if (!cv || typeof document === "undefined") {
    if (isFront) hairFront(x, look, front);
    else hairBack(x, look, front);
    return;
  }
  if (!hairCanvas) hairCanvas = document.createElement("canvas");
  if (hairCanvas.width < cv.width || hairCanvas.height < cv.height) {
    hairCanvas.width = Math.max(hairCanvas.width, cv.width);
    hairCanvas.height = Math.max(hairCanvas.height, cv.height);
  }
  const y = hairCanvas.getContext("2d");
  y.setTransform(1, 0, 0, 1, 0, 0);
  y.globalCompositeOperation = "source-over";
  y.globalAlpha = 1;
  y.clearRect(0, 0, cv.width, cv.height);
  y.setTransform(x.getTransform());
  y.lineJoin = "round";
  y.lineCap = "round";
  if (isFront) hairFront(y, look, front);
  else hairBack(y, look, front);
  hairFinish(y, look, front, isFront);
  x.save();
  const m = x.getTransform();
  const k = Math.hypot(m.a, m.b);
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalAlpha = 1;
  if (isFront && front) {
    x.shadowColor = "rgba(60,25,10,0.32)";
    x.shadowBlur = 1.4 * k;
    x.shadowOffsetY = 0.7 * k;
  }
  x.drawImage(hairCanvas, 0, 0, cv.width, cv.height, 0, 0, cv.width, cv.height);
  x.restore();
}

function hairFinish(y, look, front, isFront) {
  const H = look.hair;
  const hair = LOOK_OPTIONS.hc[look.hc];
  const lum0 = lum(hair);
  y.save();
  y.globalCompositeOperation = "source-atop";
  // deeper colour towards the ends and the nape
  const dg = y.createLinearGradient(0, 8, 0, 42);
  dg.addColorStop(0, "rgba(0,0,0,0)");
  dg.addColorStop(0.45, "rgba(0,0,0,0.06)");
  dg.addColorStop(1, "rgba(0,0,0,0.3)");
  y.fillStyle = dg;
  y.fillRect(-10, -10, 70, 70);
  const combed = !["curly", "afro", "buzz", "locs", "braids", ...CURLS].includes(H);
  if (H === "curly" || H === "afro" || (CURLS.includes(H) && H !== "ringlets")) {
    // tight coils: many small shaded bumps, light on the upper left
    const dk = shade(hair, -0.4), lt = shade(hair, 0.3);
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const wide = CURLS.includes(H);
    const tall = H === "curlylong" ? 50 : H === "curlybob" ? 38 : 34;
    const count = H === "curlylong" ? 230 : H === "curlybob" ? 180 : 140;
    for (let i = 0; i < count; i++) {
      const cx = wide ? 4 + rnd() * 40 : 6 + rnd() * 36, cy = wide ? -6 + rnd() * tall : -4 + rnd() * 34, r = 1.1 + rnd() * 0.9;
      // light hair gets softer coil shadows, or it looks spotted
      y.globalAlpha = wide && lum0 > 150 ? 0.13 : 0.3;
      y.fillStyle = dk;
      y.beginPath();
      y.arc(cx + 0.45, cy + 0.5, r, 0, TAU);
      y.fill();
      y.globalAlpha = wide && lum0 > 150 ? 0.3 : 0.22;
      y.fillStyle = lt;
      y.beginPath();
      y.arc(cx - 0.35, cy - 0.4, r * 0.55, 0, TAU);
      y.fill();
    }
  }
  if (H === "buzz") {
    // short regrowth: a fine even grain, denser at the hairline
    let seed = 3;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    y.fillStyle = shade(hair, -0.35);
    for (let i = 0; i < 260; i++) {
      y.globalAlpha = 0.18 + rnd() * 0.12;
      y.fillRect(11 + rnd() * 26, 2 + rnd() * 22, 0.32, 0.32);
    }
  }
  if (combed) {
    // fine strands fanning from the crown (or the part)
    const ox = front ? (H === "curtain" ? 24 : 27) : 24, oy = front ? 1.5 : 3;
    const len = ["long", "wavy", "bob", "flow", "ponytail"].includes(H) ? 42 : 26;
    const dk = shade(hair, -0.45), lt = hairLight(hair, lum0 > 150 ? 0.2 : 0.16);
    for (let i = 0; i < 34; i++) {
      const a = Math.PI * (0.04 + (0.92 * i) / 33);
      const ex = ox + Math.cos(Math.PI - a) * 15, ey = oy + Math.sin(a) * len;
      const bend = Math.sin(i * 2.3) * 1.6;
      y.globalAlpha = i % 3 === 0 ? 0.3 : 0.16;
      y.strokeStyle = i % 3 === 0 ? lt : dk;
      y.lineWidth = i % 3 === 0 ? 0.32 : 0.28;
      y.beginPath();
      y.moveTo(ox + (i - 16) * 0.3, oy + Math.abs(i - 16) * 0.12);
      if (H === "wavy") {
        y.bezierCurveTo((ox + ex) / 2 + 2.4, oy + (ey - oy) * 0.35, (ox + ex) / 2 - 2.4, oy + (ey - oy) * 0.7, ex, ey);
      } else {
        y.quadraticCurveTo((ox + ex) / 2 + bend + (ex - ox) * 0.25, (oy + ey) / 2 - 2, ex, ey);
      }
      y.stroke();
    }
  }
  // soft glow on the crown, upper left
  y.globalAlpha = 1;
  const gl = y.createRadialGradient(19.5, 6.5, 0, 19.5, 6.5, 8);
  const glc = rgbOf(hairLight(hair, 0.5)).join(",");
  gl.addColorStop(0, `rgba(${glc},${lum0 > 150 ? 0.18 : 0.22})`);
  gl.addColorStop(0.5, `rgba(${glc},0.07)`);
  gl.addColorStop(1, `rgba(${glc},0)`);
  y.fillStyle = gl;
  y.fillRect(-10, -10, 70, 70);
  // a faint sheen band across the crown, wide and soft
  if (combed || H === "locs") {
    const sb = y.createLinearGradient(0, 3.5, 0, 9.5);
    sb.addColorStop(0, "rgba(255,255,255,0)");
    sb.addColorStop(0.5, `rgba(${glc},0.12)`);
    sb.addColorStop(1, "rgba(255,255,255,0)");
    y.fillStyle = sb;
    y.fillRect(13, 3.5, 22, 6);
  }
  y.restore();
}

// Light on hair keeps its warmth: mix towards a warm tan, not white, so
// black hair shines brown-black instead of turning grey.
function hairLight(hex, t) {
  const [r, g, b] = rgbOf(hex);
  const [wr, wg, wb] = [214, 176, 136];
  return `rgb(${Math.round(r + (wr - r) * t)},${Math.round(g + (wg - g) * t)},${Math.round(b + (wb - b) * t)})`;
}

// Round light from the upper left: bright crown, rich middle, deep ends.
function hairPaint(x, hex, y0 = 0, y1 = 40) {
  const g = x.createRadialGradient(20, y0 + 4, 0, 20, y0 + 4, (y1 - y0) * 1.05);
  g.addColorStop(0, hairLight(hex, 0.22));
  g.addColorStop(0.22, hairLight(hex, 0.08));
  g.addColorStop(0.5, hex);
  g.addColorStop(1, shade(hex, -0.38));
  return g;
}

// A soft sheen across the crown, like light from above.
function hairShine() {}
function hairShineOld(x, front) {
  x.save();
  x.lineCap = "round";
  x.strokeStyle = "rgba(255,255,255,0.14)";
  x.lineWidth = 2.6;
  x.beginPath();
  x.arc(24, front ? 15 : 16, 8.6, Math.PI * 1.18, Math.PI * 1.55);
  x.stroke();
  x.strokeStyle = "rgba(255,255,255,0.3)";
  x.lineWidth = 0.8;
  x.beginPath();
  x.arc(24, front ? 15 : 16, 8.6, Math.PI * 1.24, Math.PI * 1.45);
  x.stroke();
  x.restore();
}

// Strands, curls and stubble drawn over the hair shapes.
function hairTexture(x, look, front, hair) {
  const H = look.hair;
  const dk = shade(hair, -0.38);
  const lt = shade(hair, 0.32);
  x.save();
  x.lineCap = "round";
  const curve = (pts, color, w, alpha) => {
    x.globalAlpha = alpha;
    x.strokeStyle = color;
    x.lineWidth = w;
    x.beginPath();
    x.moveTo(pts[0], pts[1]);
    x.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
    x.stroke();
  };
  const capStrands = false;
  if (capStrands) {
    if (front) {
      for (const i of [-2, -1, 0, 1, 2]) {
        curve([24 + i * 2.6, 10.6 + Math.abs(i) * 0.6, 24 + i * 2.2, 7.4, 24 + i * 3, 5.2 + Math.abs(i) * 0.9], dk, 0.6, 0.5);
        if (i < 2) curve([25.3 + i * 2.6, 10.4 + Math.abs(i) * 0.5, 25 + i * 2.2, 7.6, 25.6 + i * 3, 5.6 + Math.abs(i) * 0.8], lt, 0.45, 0.45);
      }
    } else {
      for (const i of [-3, -2, -1, 0, 1, 2, 3]) {
        curve([24 + i * 1.2, 6, 24 + i * 3.2, 13, 24 + i * 3.4, 22 - Math.abs(i) * 0.9], dk, 0.6, 0.45);
        if (i % 2 === 0) curve([24.8 + i * 1.2, 6.4, 24.8 + i * 3.1, 12, 25 + i * 3.2, 19], lt, 0.45, 0.4);
      }
    }
  }
  if (H === "quiff" && front) {
    curve([16, 8.6, 19, 1.6, 28.6, 1.6], dk, 0.35, 0.4);
    curve([18.4, 7.6, 22, 2.6, 30, 3.2], lt, 0.35, 0.4);
  }
  if (H === "long" || H === "wavy") {
    const wav = H === "wavy" ? 1.6 : 0.2;
    if (front) {
      for (const sx of [-1, 1]) {
        curve([24 + sx * 10.6, 15, 24 + sx * (11.6 + wav), 25, 24 + sx * 10.2, 33.6], dk, 0.45, 0.3);
        curve([24 + sx * 9, 15.6, 24 + sx * (9.4 - wav), 24, 24 + sx * 9.6, 31], lt, 0.4, 0.3);
      }
    } else {
      for (let px = 15.5; px <= 32.5; px += 2.8) {
        curve([px, 18, px + (H === "wavy" ? 1.4 : 0.2) * (px < 24 ? -1 : 1), 28, px + (px - 24) * 0.12, 37.6], dk, 0.45, 0.28);
      }
      for (let px = 17; px <= 31; px += 4.2) curve([px, 19, px, 27, px + (px - 24) * 0.1, 35], lt, 0.4, 0.25);
    }
  }
  if (H === "ponytail" && !front) {
    for (const o of [-1.4, 0, 1.4]) curve([24 + o, 11, 24 + o * 1.6, 24, 24 + o * 0.4, 34.6], o === 0 ? lt : dk, 0.55, 0.5);
  }
  if (H === "bun") {
    x.globalAlpha = 0.3;
    x.strokeStyle = dk;
    x.lineWidth = 0.4;
    x.beginPath();
    x.arc(24, 3.4, 3.4, 0.4, Math.PI * 1.6);
    x.stroke();
    x.beginPath();
    x.arc(24.4, 3.6, 1.6, Math.PI * 0.8, Math.PI * 2.2);
    x.stroke();
  }
  if (false) {
    const pts = H === "afro"
      ? (front ? [[12, 6], [17, 2], [24, 0.4], [31, 2], [36, 6], [10, 12], [38, 12], [9.6, 18], [38.4, 18]] : [[14, 5], [20, 1.6], [28, 1.6], [34, 5], [11, 12], [37, 12], [16, 10], [24, 6], [32, 10], [18, 18], [30, 18], [24, 14], [12, 20], [36, 20], [24, 22]])
      : (front ? [[14.6, 8.4], [19.6, 4.6], [25.6, 3.8], [31.6, 7], [35, 12.8], [13, 13.4]] : [[15, 19], [33, 19], [19, 22.5], [29, 22.5], [24, 23.4], [19.6, 4.6], [25.6, 3.8]]);
    x.lineWidth = 0.6;
    for (const [cx, cy] of pts) {
      x.globalAlpha = 0.35;
      x.strokeStyle = dk;
      x.beginPath();
      x.arc(cx, cy + 0.4, 2.2, Math.PI * 0.1, Math.PI * 1.2);
      x.stroke();
      x.globalAlpha = 0.35;
      x.strokeStyle = lt;
      x.beginPath();
      x.arc(cx - 0.4, cy - 0.6, 1.4, Math.PI * 1.1, Math.PI * 1.8);
      x.stroke();
    }
  }
  if (false) {
    x.globalAlpha = 0.5;
    x.fillStyle = dk;
    for (let i = 0; i < 46; i++) {
      const a = Math.PI * (1.08 + (i % 23) * 0.037);
      const r = 8.6 + (i < 23 ? 0 : 1.6);
      x.fillRect(24 + Math.cos(a) * r, (front ? 16 : 16.4) + Math.sin(a) * r, 0.5, 0.5);
    }
  }
  if (H === "braids") {
    x.globalAlpha = 0.55;
    x.strokeStyle = dk;
    x.lineWidth = 0.5;
    const beads = front ? [13.2, 34.8].flatMap((bx) => [20, 24.4, 28.8, 33.2, 37.6, 42].map((yy) => [bx + (bx < 24 ? 0.6 : -0.6) * ((yy - 20) / 10), yy])) : [20, 28].flatMap((bx) => [22, 26.4, 30.8, 35.2, 39.6, 44].map((yy) => [bx, yy]));
    for (const [bx, by] of beads) {
      x.beginPath();
      x.moveTo(bx - 1.6, by - 1);
      x.quadraticCurveTo(bx, by + 0.6, bx + 1.6, by - 1);
      x.stroke();
    }
  }
  x.restore();
}

// "The flow" (swept back, over the ears, flicks at the nape) and "curtain"
// (middle part, two fringes falling to the sides).
function hairFlowCurtain(x, look, front, hair) {
  const H = look.hair;
  const dark = shade(hair, -0.28);
  x.fillStyle = hairPaint(x, hair);
  if (!front) {
    x.beginPath();
    x.arc(24, 15.6, 11.8, Math.PI * 0.9, Math.PI * 2.1);
    if (H === "flow") {
      x.quadraticCurveTo(36.4, 22.4, 38.4, 24.8);
      x.quadraticCurveTo(31, 23.4, 24, 24.2);
      x.quadraticCurveTo(17, 23.4, 9.6, 24.8);
      x.quadraticCurveTo(11.6, 22.4, 12.2, 19.8);
    } else {
      x.quadraticCurveTo(24, 26, 12.4, 19.6);
    }
    x.closePath();
    x.fill();
    x.strokeStyle = dark;
    x.lineWidth = 0.42;
    for (const s of [-1, 1]) {
      x.beginPath();
      x.moveTo(24 + s * 2, 6);
      x.quadraticCurveTo(24 + s * 8, 13, 24 + s * (H === "flow" ? 10.5 : 8), H === "flow" ? 22.6 : 21);
      x.stroke();
    }
    return;
  }
  // crown
  x.beginPath();
  if (H === "flow") {
    x.arc(24, 14.6, 12, Math.PI * 1.0, Math.PI * 2.0);
    x.quadraticCurveTo(33.6, 9.6, 24, 9);
    x.quadraticCurveTo(14.4, 9.6, 12, 14.6);
  } else {
    x.arc(24, 15, 11.6, Math.PI * 1.02, Math.PI * 1.98);
    x.quadraticCurveTo(30, 7.6, 24, 7.6);
    x.quadraticCurveTo(18, 7.6, 12.6, 15);
  }
  x.closePath();
  x.fill();
  // locks over the ears
  for (const s of [-1, 1]) {
    const ex = 24 + s * 11.6;
    x.beginPath();
    x.moveTo(H === "flow" ? ex : ex - s * 0.4, H === "flow" ? 12 : 14);
    if (H === "flow") {
      x.quadraticCurveTo(ex - s * 0.6, 19, ex + s * 0.5, 22.6);
      x.quadraticCurveTo(ex - s * 2.2, 21.6, ex - s * 3.2, 18);
      x.quadraticCurveTo(ex - s * 3.8, 14, ex - s * 3.6, 12);
    } else {
      x.quadraticCurveTo(ex - s * 0.4, 18, ex - s * 1.2, 21.4);
      x.quadraticCurveTo(ex - s * 2.6, 17, ex - s * 3, 12.6);
      x.quadraticCurveTo(ex - s * 1.4, 12.4, ex - s * 0.4, 14);
    }
    x.closePath();
    x.fill();
  }
  if (H === "curtain") {
    // two fringes from a middle part, swinging out to the temples
    for (const s of [-1, 1]) {
      x.beginPath();
      x.moveTo(24 + s * 0.4, 5.6);
      x.quadraticCurveTo(24 + s * 10, 6.8, 24 + s * 10.8, 18.6);
      x.quadraticCurveTo(24 + s * 8.6, 13.6, 24 + s * 5.4, 12.4);
      x.quadraticCurveTo(24 + s * 2, 11, 24 + s * 0.4, 5.6);
      x.closePath();
      x.fill();
      x.strokeStyle = dark;
      x.lineWidth = 0.42;
      x.beginPath();
      x.moveTo(24 + s * 1.6, 7);
      x.quadraticCurveTo(24 + s * 7.6, 9, 24 + s * 9, 15.4);
      x.stroke();
      x.lineWidth = 0.5;
      x.beginPath();
      x.moveTo(24 + s * 0.6, 6.4);
      x.quadraticCurveTo(24 + s * 2.2, 11, 24 + s * 5.4, 12.4);
      x.quadraticCurveTo(24 + s * 8.6, 13.6, 24 + s * 10.6, 18.2);
      x.stroke();
    }
    line(x, [24, 4.6, 24, 8.4], dark, 0.5);
  } else {
    // strands combed back
    x.strokeStyle = dark;
    x.lineWidth = 0.42;
    for (const px of [17.5, 21.5, 26.5, 30.5]) {
      x.beginPath();
      x.moveTo(px, 9.6);
      x.quadraticCurveTo(px + (24 - px) * 0.1, 6.8, 24 + (px - 24) * 0.55, 4.6);
      x.stroke();
    }
  }
  hairShine(x, true);
}

// ---- headwear and glasses -------------------------------------------------
// Hats (drawn over a photo face too) vs. things only on a drawn face.
const HATS = ["cap", "bucket", "fez", "beanie", "headphones", "beret", "headband", "hijab", "flowers", "tiara"];

function drawAcc(x, look, front, overPhoto) {
  const top = LOOK_OPTIONS.color[look.color];
  switch (look.acc) {
    case "cap":
      x.fillStyle = "#720000";
      x.beginPath();
      x.arc(24, 12, 11.8, Math.PI, TAU);
      x.closePath();
      x.fill();
      x.strokeStyle = "rgba(251,250,244,0.25)";
      x.lineWidth = 0.8;
      x.beginPath();
      x.moveTo(24, 0.4);
      x.lineTo(24, 12);
      x.stroke();
      x.fillStyle = "#5a0000";
      if (front) {
        x.beginPath();
        x.ellipse(24, 12, 14.5, 3.1, 0, 0, TAU);
        x.fill();
      } else {
        x.fillRect(18, 10, 12, 2.4);
      }
      dot(x, 24, 1, 1.5, "#f7e5d0");
      if (front) {
        // tulip X logo, simplified
        line(x, [21.4, 4.6, 26.6, 9.4], "#f7e5d0", 1.3);
        line(x, [26.6, 4.6, 21.4, 9.4], "#f7e5d0", 1.3);
      }
      break;
    case "bucket": {
      const c = close(top, "#b8a47c") ? "#5f6b4a" : "#b8a47c";
      const g = x.createLinearGradient(0, 0, 0, 14);
      g.addColorStop(0, shade(c, 0.08));
      g.addColorStop(1, shade(c, -0.12));
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(14.4, 10.6);
      x.quadraticCurveTo(15, 0.6, 24, 0.4);
      x.quadraticCurveTo(33, 0.6, 33.6, 10.6);
      x.closePath();
      x.fill();
      // soft brim all round
      x.fillStyle = shade(c, -0.06);
      x.beginPath();
      x.moveTo(10, 13.6);
      x.quadraticCurveTo(12, 9.4, 15, 9.6);
      x.lineTo(33, 9.6);
      x.quadraticCurveTo(36, 9.4, 38, 13.6);
      x.quadraticCurveTo(24, 11.6, 10, 13.6);
      x.closePath();
      x.fill();
      x.fillStyle = shade(c, -0.3);
      x.fillRect(14.6, 8.4, 18.8, 1.4);
      x.strokeStyle = shade(c, -0.2);
      x.lineWidth = 0.4;
      x.beginPath();
      x.moveTo(15.4, 6);
      x.quadraticCurveTo(24, 4.6, 32.6, 6);
      x.stroke();
      break;
    }
    case "fez":
      x.fillStyle = "#b01c1c";
      x.beginPath();
      x.moveTo(15.5, 8.5);
      x.lineTo(17.5, 0.5);
      x.lineTo(30.5, 0.5);
      x.lineTo(32.5, 8.5);
      x.closePath();
      x.fill();
      x.fillStyle = "rgba(12,12,12,0.15)";
      x.fillRect(15.6, 6.4, 16.8, 2.1);
      x.strokeStyle = "rgba(12,12,12,0.4)";
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(15.5, 8.5);
      x.lineTo(17.5, 0.5);
      x.lineTo(30.5, 0.5);
      x.lineTo(32.5, 8.5);
      x.closePath();
      x.stroke();
      line(x, [24, 0.8, 30.5, 2, 31.5, 9], "#1c1c1e", 1.4);
      dot(x, 31.5, 9.6, 1.4, "#1c1c1e");
      break;
    case "beanie":
      x.fillStyle = top;
      x.beginPath();
      x.arc(24, 13, 12, Math.PI, TAU);
      x.closePath();
      x.fill();
      x.fillStyle = shade(top, -0.25);
      rr(x, 11.6, 9.6, 24.8, 5.2, 2);
      x.fill();
      for (let px = 13.5; px < 35; px += 2.4) line(x, [px, 10.2, px, 14.2], shade(top, -0.4), 0.6);
      dot(x, 24, 1.4, 3.2, shade(top, 0.3));
      break;
    case "beret":
      x.fillStyle = "#1c1c1e";
      x.beginPath();
      x.ellipse(21.5, 6.6, 13.4, 5.2, -0.18, 0, TAU);
      x.fill();
      x.fillStyle = "#2c2c2e";
      x.beginPath();
      x.ellipse(20.5, 5.4, 9, 2.6, -0.18, 0, TAU);
      x.fill();
      line(x, [21, 1.6, 21.6, -1], "#1c1c1e", 1.6);
      break;
    case "headband": {
      const c = close(top, "#fbfaf4") ? "#720000" : top;
      x.strokeStyle = c;
      x.lineWidth = 2.8;
      x.beginPath();
      x.arc(24, 16, 11.3, Math.PI * 1.06, Math.PI * 1.94);
      x.stroke();
      if (front) {
        x.fillStyle = shade(c, -0.15);
        x.beginPath();
        x.ellipse(31.5, 6.5, 3, 1.8, 0.6, 0, TAU);
        x.ellipse(34.8, 9, 3, 1.8, 1.2, 0, TAU);
        x.fill();
        dot(x, 33, 7.8, 1.3, shade(c, -0.3));
      }
      break;
    }
    case "flowers": {
      const cols = ["#b01c1c", "#f7e5d0", "#e07aa5", "#d9a21b", "#b01c1c", "#f7e5d0", "#e07aa5"];
      const span = front ? [1.08, 1.92] : [0.95, 2.05];
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (span[0] + ((span[1] - span[0]) * i) / 6);
        const cx = 24 + Math.cos(a) * 11.4, cy = 15.5 + Math.sin(a) * 11.4;
        for (let p = 0; p < 5; p++) dot(x, cx + Math.cos((p * TAU) / 5) * 1.6, cy + Math.sin((p * TAU) / 5) * 1.6, 1.25, cols[i]);
        dot(x, cx, cy, 0.9, i % 2 ? "#d9a21b" : "#fbfaf4");
      }
      x.fillStyle = "#127c74";
      for (const a of [1.2, 1.5, 1.8]) {
        x.beginPath();
        x.ellipse(24 + Math.cos(Math.PI * a) * 12.6, 15.5 + Math.sin(Math.PI * a) * 12.6, 1.6, 0.8, Math.PI * a, 0, TAU);
        x.fill();
      }
      break;
    }
    case "hijab": {
      const c = close(top, "#f2f2f2") ? "#f7e5d0" : top;
      const g = x.createLinearGradient(0, 2, 0, 36);
      g.addColorStop(0, shade(c, 0.08));
      g.addColorStop(1, shade(c, -0.2));
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(24, 2.2);
      x.bezierCurveTo(40, 2.2, 38.5, 22, 37, 27);
      x.quadraticCurveTo(38, 34, 32, 36);
      x.lineTo(16, 36);
      x.quadraticCurveTo(10, 34, 11, 27);
      x.bezierCurveTo(9.5, 22, 8, 2.2, 24, 2.2);
      x.closePath();
      if (front) {
        x.moveTo(24, 7.4);
        x.bezierCurveTo(16.4, 7.4, 15.2, 13, 15.6, 18);
        x.bezierCurveTo(16, 23.6, 19.6, 26.4, 24, 26.4);
        x.bezierCurveTo(28.4, 26.4, 32, 23.6, 32.4, 18);
        x.bezierCurveTo(32.8, 13, 31.6, 7.4, 24, 7.4);
        x.closePath();
      }
      x.fill("evenodd");
      x.strokeStyle = shade(c, -0.32);
      x.lineWidth = 0.9;
      x.stroke();
      if (!front) line(x, [24, 6, 24, 34], shade(c, -0.22), 0.8);
      break;
    }
    case "glasses":
      if (overPhoto) break;
      x.fillStyle = "#1c1c1e";
      if (front) {
        rr(x, 15.2, 14, 7.8, 5.2, 2);
        x.fill();
        rr(x, 25, 14, 7.8, 5.2, 2);
        x.fill();
        x.fillRect(22, 15, 4, 1.4);
        x.fillStyle = "rgba(255,255,255,0.35)";
        x.fillRect(16.4, 15, 2.2, 1);
        x.fillRect(26.2, 15, 2.2, 1);
      } else {
        x.fillRect(12.5, 15, 23, 1.6);
      }
      break;
    case "aviator":
      if (overPhoto) break;
      if (front) {
        for (const cx of [19.6, 28.4]) {
          const lg = x.createLinearGradient(0, 14, 0, 20.4);
          lg.addColorStop(0, "#3a2f2a");
          lg.addColorStop(1, "#8a6a4a");
          x.fillStyle = lg;
          x.beginPath();
          x.moveTo(cx - 3.8, 14.6);
          x.lineTo(cx + 3.8, 14.6);
          x.quadraticCurveTo(cx + 4, 20.6, cx, 20.6);
          x.quadraticCurveTo(cx - 4, 20.6, cx - 3.8, 14.6);
          x.closePath();
          x.fill();
          x.strokeStyle = GOLD;
          x.lineWidth = 0.6;
          x.stroke();
          line(x, [cx - 2.4, 15.6, cx - 0.8, 15.6], "rgba(255,255,255,0.45)", 0.6);
        }
        line(x, [23.4, 15, 24.6, 15], GOLD, 0.7);
        line(x, [15.8, 15, 13.2, 15.6], GOLD, 0.7);
        line(x, [32.2, 15, 34.8, 15.6], GOLD, 0.7);
      } else {
        line(x, [12.8, 15.6, 35.2, 15.6], GOLD, 0.8);
      }
      break;
    case "specs":
      if (overPhoto) break;
      if (front) {
        x.strokeStyle = "#6b4226";
        x.lineWidth = 1.1;
        x.fillStyle = "rgba(200,225,240,0.25)";
        x.beginPath();
        x.arc(20, 16.8, 3.4, 0, TAU);
        x.fill();
        x.stroke();
        x.beginPath();
        x.arc(28, 16.8, 3.4, 0, TAU);
        x.fill();
        x.stroke();
        line(x, [23.4, 16.4, 24.6, 16.4], "#6b4226", 1);
        line(x, [16.6, 16.4, 13.4, 16], "#6b4226", 1);
        line(x, [31.4, 16.4, 34.6, 16], "#6b4226", 1);
      } else {
        line(x, [12.8, 16, 35.2, 16], "#6b4226", 1.1);
      }
      break;
    case "headphones":
      x.strokeStyle = "#1c1c1e";
      x.lineWidth = 2.6;
      x.beginPath();
      x.arc(24, 15, 12.6, Math.PI * 1.05, Math.PI * 1.95);
      x.stroke();
      x.fillStyle = "#1c1c1e";
      rr(x, 9.5, 12, 5, 9, 2);
      x.fill();
      rr(x, 33.5, 12, 5, 9, 2);
      x.fill();
      x.fillStyle = "#b01c1c";
      x.fillRect(10.5, 14, 3, 5);
      x.fillRect(34.5, 14, 3, 5);
      break;
    case "tiara": {
      // a silver tiara set with small crystals and a bordeaux stone
      const band = (a0, a1, r, color, w) => {
        x.strokeStyle = color;
        x.lineWidth = w;
        x.beginPath();
        x.arc(24, 15.5, r, Math.PI * a0, Math.PI * a1);
        x.stroke();
      };
      if (front) {
        const pts = [];
        for (let i = 0; i <= 8; i++) {
          const a = Math.PI * (1.2 + (0.6 * i) / 8);
          pts.push([24 + Math.cos(a) * 11.4, 15.5 + Math.sin(a) * 11.4, a, i]);
        }
        x.fillStyle = "#dfe3ea";
        for (const [px, py, a, i] of pts) {
          const tall = i === 4 ? 4.6 : i % 2 ? 1.6 : 2.8;
          const nx = Math.cos(a), ny = Math.sin(a);
          x.beginPath();
          x.moveTo(px - ny * 1.3, py + nx * 1.3);
          x.lineTo(px + nx * tall, py + ny * tall);
          x.lineTo(px + ny * 1.3, py - nx * 1.3);
          x.closePath();
          x.fill();
        }
        band(1.2, 1.8, 11.4, "#c9ccd4", 1.3);
        band(1.24, 1.5, 11.4, "rgba(255,255,255,0.8)", 0.4);
        for (const [px, py, a, i] of pts) {
          const nx = Math.cos(a), ny = Math.sin(a);
          if (i === 4) {
            dot(x, px + nx * 2.4, py + ny * 2.4, 1.3, "#b01c1c");
            dot(x, px + nx * 2.4 - 0.4, py + ny * 2.4 - 0.4, 0.4, "#ffd0d0");
          } else if (i % 2 === 0) dot(x, px + nx * 1.4, py + ny * 1.4, 0.55, "#ffffff");
        }
      } else {
        band(1.25, 1.75, 11.6, "#c9ccd4", 1.1);
      }
      break;
    }
    case "tulip": {
      if (overPhoto) break;
      // the brand's tulip, pinned in the hair
      const cx = front ? 33 : 15, cy = 7;
      x.fillStyle = "#b01c1c";
      x.beginPath();
      x.moveTo(cx - 4, cy - 3);
      x.lineTo(cx - 2, cy + 3);
      x.lineTo(cx + 2, cy + 3);
      x.lineTo(cx + 4, cy - 3);
      x.lineTo(cx + 1.5, cy - 0.5);
      x.lineTo(cx, cy - 4);
      x.lineTo(cx - 1.5, cy - 0.5);
      x.closePath();
      x.fill();
      line(x, [cx, cy + 3, cx, cy + 7], "#127c74", 1.4);
      break;
    }
  }
}

// ---- sprite cache ---------------------------------------------------------
const cache = new Map();
const CACHE_MAX = 1600;
// kind: "stand" | "walk1" | "walk2" | "bust"; view: "front" | "back"
export function avatarSprite(look, kind, view, { badge = "", accOnly = false } = {}) {
  const key = lookKey(look) + "|" + kind + "|" + view + "|" + badge + (accOnly ? "|acc" : "");
  let c = cache.get(key);
  if (c) return c;
  if (accOnly && !HATS.includes(look.acc)) return null;
  // Busts are drawn small (a full hall), standing figures a bit sharper.
  const k = kind === "bust" ? 1.25 : 2;
  const h = kind === "bust" ? BUST_H : FIG_H;
  const pad = 6;
  c = document.createElement("canvas");
  c.width = Math.round(FIG_W * k);
  c.height = Math.round((h + pad) * k);
  const x = c.getContext("2d");
  x.scale(k, k);
  x.translate(0, pad);
  if (kind === "bust") {
    x.beginPath();
    x.rect(-2, -pad, FIG_W + 4, h);
    x.clip();
  }
  drawFigure(x, look, kind === "bust" ? "stand" : kind, view, { badge, accOnly });
  c.pad = pad;
  c.logicalH = h + pad;
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(key, c);
  return c;
}

function fitCanvas(canvas, fw, fh) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || fw, h = canvas.clientHeight || fh;
  if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
  if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
  const x = canvas.getContext("2d");
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, w, h);
  return { x, w, h };
}

// Big preview for the dressing room, standing on a small round podium.
export function drawPreview(canvas, look, view = "front", pose = "stand") {
  const { x, w, h } = fitCanvas(canvas, 160, 260);
  const k = Math.min(w / (FIG_W + 4), (h - 24) / (FIG_H + 6));
  const floor = h - 18;
  const rx = Math.min(w * 0.42, 34 * k * 0.6 + 26), ry = rx * 0.22;
  // podium: bordeaux side, cream top
  x.fillStyle = "#4a0000";
  x.beginPath();
  x.ellipse(w / 2, floor + 5, rx, ry, 0, 0, TAU);
  x.fill();
  x.fillRect(w / 2 - rx, floor, rx * 2, 5);
  const pg = x.createRadialGradient(w / 2, floor - ry * 0.4, 2, w / 2, floor, rx);
  pg.addColorStop(0, "#fbfaf4");
  pg.addColorStop(1, "#e9d3b8");
  x.fillStyle = pg;
  x.beginPath();
  x.ellipse(w / 2, floor, rx, ry, 0, 0, TAU);
  x.fill();
  x.strokeStyle = "#720000";
  x.lineWidth = 1.5;
  x.beginPath();
  x.ellipse(w / 2, floor, rx - 4, ry - 1.5, 0, 0, TAU);
  x.stroke();
  // shadow under the feet
  x.fillStyle = "rgba(12,12,12,0.22)";
  x.beginPath();
  x.ellipse(w / 2, floor, 13 * k * 0.6, 3 * k * 0.6, 0, 0, TAU);
  x.fill();
  x.save();
  x.translate(w / 2 - (FIG_W * k) / 2, floor - (FIG_H - 1) * k);
  x.scale(k, k);
  drawFigure(x, look, pose, view, {});
  x.restore();
}

// Small option tile: the current look wearing one option, cropped to where
// that option shows (head, upper body, legs or the whole figure).
const CROPS = { head: [8.5, -4, 31, 31], upper: [4, 12, 40, 48], legs: [5, 58, 38, 54], full: [-4, -6, 56, 118] };
export function drawThumb(canvas, look, crop = "full", view = "front") {
  const { x, w, h } = fitCanvas(canvas, 56, 56);
  const [cx, cy, cw, ch] = CROPS[crop] || CROPS.full;
  const k = Math.min(w / cw, h / ch);
  x.save();
  x.translate((w - cw * k) / 2 - cx * k, (h - ch * k) / 2 - cy * k);
  x.scale(k, k);
  drawFigure(x, look, "stand", view, {});
  x.restore();
}
