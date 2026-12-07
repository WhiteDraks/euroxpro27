// EUROXPRO'27 app — dressable hall avatars.
// A look is a handful of choices from fixed lists (kept in step with LOOK in
// lib/api.js), drawn here as small sprites: standing, two walking frames and
// a seated bust, each from the front and from behind. Sprites are cached, so
// a full hall draws each look once.
//
// Colour lists only ever grow at the end: saved looks store colour indexes,
// so a new colour goes last (named lists, like hair, can be reordered) and the dressing room shows swatches in its own order.

export const LOOK_OPTIONS = {
  top: ["tee", "suit", "hoodie", "dress", "kaftan", "jersey", "shirt", "polo", "sweater", "blazer", "bomber", "cepken"],
  color: ["#720000", "#b01c1c", "#e8938c", "#f7e5d0", "#f2f2f2", "#1c1c1e", "#1f3a5f", "#2f6db0", "#127c74", "#6b7d2a", "#d9a21b", "#8e6bbf",
    "#e2702e", "#2aa3c4", "#c8507a", "#6a4630", "#9aa3a8", "#2e5d3a"],
  pants: ["#1c1c1e", "#2f4a77", "#c9b79c", "#6d6d72", "#720000", "#f2f2f2", "#4b3527", "#2e5d3a", "#f7e5d0", "#1f3a5f"],
  acc: ["none", "cap", "fez", "beanie", "glasses", "headphones", "tulip", "beret", "specs", "headband", "hijab", "flowers"],
  skin: ["#f5d0b5", "#e8b894", "#d09a6e", "#a86f45", "#7a4a2a", "#4f2f1b", "#fde4d0", "#3a2214"],
  hair: ["short", "flow", "curtain", "quiff", "buzz", "curly", "afro", "long", "wavy", "bun", "ponytail", "braids", "none"],
  hc: ["#1c1410", "#4a2c17", "#8a5a2b", "#c99a4b", "#b9b9b9", "#7a1c1c", "#e9d6a0", "#a8431a", "#e07aa5", "#3d6fb6"],
  bottom: ["trousers", "jeans", "shorts", "skirt", "salvar"],
  shoes: ["#1c1c1e", "#fbfaf4", "#6b4226", "#720000", "#2f6db0"],
  extra: ["none", "lanyard", "tie", "bowtie", "scarf", "necklace", "nazar", "bag"],
  beard: ["none", "stubble", "full", "mustache", "goatee"],
  face: ["smile", "grin", "calm", "wink"],
};
// Keys whose value is a name from the list; the rest are colour indexes.
const NAMED = ["top", "acc", "hair", "bottom", "extra", "beard", "face"];
const KEYS = Object.keys(LOOK_OPTIONS);

// Swatch order in the dressing room (light to dark, or by hue), as indexes.
export const SWATCH_ORDER = {
  color: [0, 1, 14, 2, 12, 10, 3, 4, 16, 5, 6, 7, 13, 8, 17, 9, 15, 11],
  pants: [0, 3, 9, 1, 6, 2, 8, 5, 7, 4],
  skin: [6, 0, 1, 2, 3, 4, 5, 7],
  hc: [0, 1, 2, 7, 3, 6, 4, 5, 8, 9],
};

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
  const top = any(["tee", "tee", "hoodie", "suit", "jersey", "dress", "shirt", "polo", "sweater", "blazer", "bomber", "tee"]);
  const hair = any(["short", "long", "bun", "curly", "ponytail", "wavy", "buzz", "quiff", "flow", "curtain", "short", "long"]);
  const longHair = ["long", "bun", "ponytail", "wavy"].includes(hair);
  return normalize({
    top,
    color: pick(LOOK_OPTIONS.color.length),
    pants: any([0, 0, 1, 1, 2, 3, 9, 6]),
    acc: any(["none", "none", "none", "none", "none", "glasses", "cap", "headphones", "beanie", "specs"]),
    skin: pick(LOOK_OPTIONS.skin.length),
    hair,
    hc: any([0, 0, 1, 1, 2, 3, 6, 7]),
    bottom: top === "dress" ? "trousers" : any(["trousers", "trousers", "jeans", "jeans", longHair ? "skirt" : "shorts"]),
    shoes: any([0, 0, 1, 1, 2]),
    extra: any(["none", "none", "lanyard", "lanyard", "lanyard", "scarf", "necklace", "bag"]),
    beard: longHair ? "none" : any(["none", "none", "none", "stubble", "full", "mustache"]),
    face: any(["smile", "smile", "smile", "grin", "calm"]),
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

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
const lum = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11;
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
function bodySpace(x) {
  x.translate(0, BODY.y0);
  x.scale(1, BODY.sy);
  x.translate(0, -BODY.y0);
}
const TAU = Math.PI * 2;
const OUTLINE = "rgba(12,12,12,0.34)";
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

const LONG_SLEEVE = ["suit", "hoodie", "kaftan", "shirt", "sweater", "blazer", "bomber", "cepken"];
const COVERS_LEGS = { dress: 90, kaftan: 100 };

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
    hairBack(x, look, front);
  }
  x.restore();

  x.save();
  bodySpace(x);
  drawLegs(x, look, step);
  drawArms(x, look, step);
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
  drawExtra(x, look, front, top);
  x.restore();

  x.save();
  headSpace(x);
  // Long hair falls over the ears, so they are left out.
  if (!hijab && !["long", "wavy", "flow"].includes(look.hair)) {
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
  if (!hijab) {
    x.save();
    hairVolume(x, look);
    hairFront(x, look, front);
    x.restore();
  }
  drawAcc(x, look, front, false);
  x.restore();
}

// Hair is drawn a little larger than the skull it sits on, so it has body
// instead of being painted onto the head. Close crops stay close.
function hairVolume(x, look) {
  const k = { buzz: [1.03, 1.03], none: [1, 1], afro: [1.06, 1.06], curly: [1.14, 1.12] }[look.hair] || [1.13, 1.12];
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

// ---- legs and shoes -------------------------------------------------------
function drawLegs(x, look, step) {
  const O = LOOK_OPTIONS;
  const pants = O.pants[look.pants];
  const skin = O.skin[look.skin];
  const shoe = O.shoes[look.shoes];
  const covered = COVERS_LEGS[look.top];
  const style = covered ? "bare" : look.bottom;
  const legSkin = shade(skin, -0.08);
  for (const side of [-1, 1]) {
    const swing = step * side * 4;
    const lx = 24 + side * 5.5;
    const at = (y) => lx + swing * ((y - 64) / 40);
    if (style === "bare") {
      line(x, [lx, 64, at(84), 84], legSkin, 7.6);
      line(x, [at(84), 84, lx + swing, 103], legSkin, 6.2);
    } else if (style === "shorts") {
      line(x, [at(80), 80, lx + swing, 103], legSkin, 6.6);
      line(x, [at(88) - 1.6, 87, at(88) - 1.6, 89], shade(skin, -0.2), 1.2);
      line(x, [lx - side * 0.5, 63, at(81), 81], shade(pants, -0.06), 10.5);
      line(x, [at(78.5) - 5, 79.5, at(78.5) + 5, 79.5], shade(pants, -0.3), 1.2);
    } else if (style === "skirt") {
      line(x, [at(82), 82, lx + swing, 103], legSkin, 6.4);
    } else if (style === "salvar") {
      line(x, [lx, 64, at(92), 92], shade(pants, -0.04), 13);
      line(x, [at(92), 92, lx + swing, 101], shade(pants, -0.12), 8);
      x.strokeStyle = shade(pants, -0.3);
      x.lineWidth = 1;
      for (const yy of [74, 82, 89]) {
        x.beginPath();
        x.moveTo(at(yy) - 5, yy);
        x.quadraticCurveTo(at(yy), yy + 2.5, at(yy) + 5, yy);
        x.stroke();
      }
      line(x, [at(99) - 4, 99.5, at(99) + 4, 99.5], GOLD, 1.6);
    } else {
      // trousers / jeans: fuller at the thigh, narrower at the ankle
      line(x, [lx, 64, at(84), 84], shade(pants, -0.06), 10.2);
      line(x, [at(84), 84, lx + swing, 102], shade(pants, -0.1), 8.6);
      line(x, [at(83) - side * 3, 66, at(83) - side * 3.4, 84], "rgba(255,255,255,0.08)", 2.4);
      if (style === "jeans") {
        line(x, [at(70) + side * 2.6, 70, lx + swing + side * 2.6, 99], "rgba(233,190,110,0.75)", 0.8);
        line(x, [lx + swing - 4.4, 98.5, lx + swing + 4.4, 98.5], shade(pants, 0.18), 2.2);
      } else {
        line(x, [at(72), 72, lx + swing, 99], shade(pants, -0.24), 0.9);
      }
    }
    // shoe: upper, sole and a highlight
    const sx = lx + swing;
    x.fillStyle = shade(shoe, -0.05);
    rr(x, sx - 5.8, 101.5, 11.6, 6.6, 3.2);
    x.fill();
    x.fillStyle = light(shoe) ? "#c9c3b5" : "#fbfaf4";
    x.globalAlpha = light(shoe) ? 1 : 0.22;
    x.fillRect(sx - 5.6, 106.4, 11.2, 1.6);
    x.globalAlpha = 1;
    dot(x, sx - 2.4, 103.6, 1.1, "rgba(255,255,255,0.35)");
  }
  if (style === "skirt") {
    const g = x.createLinearGradient(0, 62, 0, 86);
    g.addColorStop(0, shade(pants, 0.04));
    g.addColorStop(1, shade(pants, -0.2));
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(12, 62);
    x.lineTo(36, 62);
    x.lineTo(40 + step, 85);
    x.quadraticCurveTo(24, 88, 8 + step, 85);
    x.closePath();
    x.fill();
    x.strokeStyle = OUTLINE;
    x.lineWidth = 1;
    x.stroke();
    x.strokeStyle = shade(pants, -0.28);
    for (const px of [18, 24, 30]) line(x, [px, 66, px + (px - 24) * 0.35, 85], shade(pants, -0.28), 0.8);
  }
}

// ---- arms -----------------------------------------------------------------
function drawArms(x, look, step) {
  const O = LOOK_OPTIONS;
  const top = O.color[look.color];
  const skin = O.skin[look.skin];
  const sleeveColor = look.top === "cepken" ? "#fbfaf4" : look.top === "blazer" || look.top === "suit" ? shade(top, -0.06) : shade(top, -0.1);
  const long = LONG_SLEEVE.includes(look.top);
  for (const side of [-1, 1]) {
    const swing = -step * side * 5;
    const sx = 24 + side * 14.5;
    const hx = sx + side * 2 + swing, hy = 64;
    const elbowY = long ? 61 : 44;
    const ex = sx + side * 1.5 + swing * ((elbowY - 32) / 32);
    line(x, [sx, 31, ex, elbowY], sleeveColor, 7.8);
    if (!long) line(x, [ex - 3.6, elbowY - 0.5, ex + 3.6, elbowY - 0.5], shade(top, -0.3), 1.1);
    line(x, [ex, elbowY, hx, hy - 1], skin, 5.6);
    if (long) {
      const cuff = look.top === "sweater" || look.top === "bomber" ? shade(sleeveColor === "#fbfaf4" ? top : top, -0.28) : look.top === "suit" || look.top === "blazer" ? "#fbfaf4" : shade(top, -0.25);
      line(x, [ex - 3.4, elbowY + 0.8, ex + 3.4, elbowY + 0.8], cuff, 2);
    }
    // hand: palm, thumb and a hint of fingers
    x.fillStyle = shade(skin, -0.04);
    x.beginPath();
    x.ellipse(hx, hy + 0.6, 2.7, 3.7, side * 0.12, 0, TAU);
    x.fill();
    x.beginPath();
    x.ellipse(hx - side * 2.1, hy - 0.4, 1.1, 2.1, -side * 0.5, 0, TAU);
    x.fill();
    x.strokeStyle = shade(skin, -0.24);
    x.lineWidth = 0.5;
    x.beginPath();
    x.moveTo(hx - 1, hy + 2.2);
    x.lineTo(hx - 1, hy + 3.8);
    x.moveTo(hx + 0.6, hy + 2.4);
    x.lineTo(hx + 0.6, hy + 4);
    x.stroke();
  }
}

// ---- torso ----------------------------------------------------------------
function torsoPath(x, look) {
  x.beginPath();
  x.moveTo(10, 34);
  x.quadraticCurveTo(10, 27, 18, 27);
  x.lineTo(30, 27);
  x.quadraticCurveTo(38, 27, 38, 34);
  if (look.top === "dress") {
    x.lineTo(35, 54);
    x.lineTo(42, 89);
    x.quadraticCurveTo(24, 93, 6, 89);
    x.lineTo(13, 54);
  } else if (look.top === "kaftan") {
    x.lineTo(39.5, 100);
    x.lineTo(8.5, 100);
  } else if (look.top === "blazer" || look.top === "suit") {
    x.lineTo(37.5, 70);
    x.lineTo(10.5, 70);
  } else {
    // chest, a slightly narrower waist, then the hips
    x.bezierCurveTo(38.4, 44, 35.8, 52, 36.2, 60);
    x.lineTo(37, 68);
    x.lineTo(11, 68);
    x.lineTo(11.8, 60);
    x.bezierCurveTo(12.2, 52, 9.6, 44, 10, 34);
  }
  x.closePath();
}

function drawTorso(x, look, front, badge) {
  const O = LOOK_OPTIONS;
  const top = O.color[look.color];
  const T = look.top;
  const ink = light(top) ? "rgba(12,12,12,0.55)" : "rgba(251,250,244,0.88)";
  const g = x.createLinearGradient(0, 27, 0, T === "kaftan" ? 100 : 70);
  g.addColorStop(0, shade(top, 0.1));
  g.addColorStop(1, shade(top, -0.24));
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

  if (T === "cepken" || T === "blazer") {
    // shirt / tee underneath
    x.fillStyle = T === "cepken" ? "#fbfaf4" : close(top, "#fbfaf4") ? "#1c1c1e" : "#fbfaf4";
    if (front) x.fillRect(19, 26, 10, 46);
  }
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

  x.strokeStyle = OUTLINE;
  x.lineWidth = 1.1;
  torsoPath(x, look);
  x.stroke();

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
  if ((E === "tie" && look.top !== "suit") || E === "bowtie") {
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
  if (E === "nazar" && front) {
    // the blue evil-eye bead, pinned on the chest
    dot(x, 16.5, 38, 3.6, "#1c4fa0");
    dot(x, 16.5, 38, 2.5, "#fbfaf4");
    dot(x, 16.5, 38, 1.6, "#5fb2e6");
    dot(x, 16.5, 38, 0.8, "#0c0c0c");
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
  const iris = lum(hair) > 170 && !dark ? "#4d6f8a" : dark ? "#2a170d" : "#4a2e1c";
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
  if (B === "mustache" || B === "goatee") {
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
  x.beginPath();
  if (front) {
    x.arc(24, 15, 11.5, Math.PI * 1.02, Math.PI * 1.98);
    if (H === "quiff") {
      x.quadraticCurveTo(30, 6, 21, 8.5);
      x.quadraticCurveTo(15, 9, 12.6, 15);
    } else {
      // side-swept fringe ending in soft points
      x.quadraticCurveTo(34.6, 11.4, 32.4, 12.4);
      x.quadraticCurveTo(31.2, 10, 28.6, 9.6);
      x.quadraticCurveTo(27.4, 11.6, 25.4, 11.8);
      x.quadraticCurveTo(24.6, 9.4, 21.6, 9.2);
      x.quadraticCurveTo(20.4, 11.2, 18.2, 11.8);
      x.quadraticCurveTo(17.6, 10, 15.6, 10.6);
      x.quadraticCurveTo(13.2, 12, 12.6, 15);
    }
  } else {
    // nape with a few soft points
    x.arc(24, 16, 11.6, Math.PI * 0.92, Math.PI * 2.08);
    x.quadraticCurveTo(34.4, 21, 32.4, 22.4);
    x.quadraticCurveTo(31, 21, 29.4, 22.6);
    x.quadraticCurveTo(27.6, 23.6, 26.4, 22.6);
    x.quadraticCurveTo(25, 24.4, 23, 22.8);
    x.quadraticCurveTo(21.4, 23.8, 19.8, 22.6);
    x.quadraticCurveTo(17.6, 23.2, 16, 21.8);
    x.quadraticCurveTo(13.4, 21, 12.6, 18);
  }
  x.closePath();
  x.fill();
  if (H === "quiff" && front) {
    x.beginPath();
    x.moveTo(15, 9);
    x.quadraticCurveTo(20, -1.5, 31, 3.5);
    x.quadraticCurveTo(26, 4.5, 24, 9);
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

// Round light from the upper left: bright crown, rich middle, deep ends.
function hairPaint(x, hex, y0 = 0, y1 = 40) {
  const g = x.createRadialGradient(20, y0 + 4, 0, 20, y0 + 4, (y1 - y0) * 1.05);
  g.addColorStop(0, shade(hex, 0.3));
  g.addColorStop(0.22, shade(hex, 0.08));
  g.addColorStop(0.5, hex);
  g.addColorStop(1, shade(hex, -0.38));
  return g;
}

// A soft sheen across the crown, like light from above.
function hairShine(x, front) {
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
  const capStrands = ["short", "long", "wavy", "bun", "ponytail", "braids", "quiff"].includes(H);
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
    curve([17, 8.6, 21, 1.6, 29.6, 3.6], dk, 0.6, 0.55);
    curve([19, 8.8, 23, 3, 28, 4.4], lt, 0.5, 0.55);
  }
  if (H === "long" || H === "wavy") {
    const wav = H === "wavy" ? 1.6 : 0.2;
    if (front) {
      for (const sx of [-1, 1]) {
        curve([24 + sx * 10.6, 15, 24 + sx * (11.6 + wav), 25, 24 + sx * 10.2, 33.6], dk, 0.6, 0.5);
        curve([24 + sx * 9, 15.6, 24 + sx * (9.4 - wav), 24, 24 + sx * 9.6, 31], lt, 0.5, 0.45);
      }
    } else {
      for (let px = 15.5; px <= 32.5; px += 2.8) {
        curve([px, 18, px + (H === "wavy" ? 1.4 : 0.2) * (px < 24 ? -1 : 1), 28, px + (px - 24) * 0.12, 37.6], dk, 0.6, 0.45);
      }
      for (let px = 17; px <= 31; px += 4.2) curve([px, 19, px, 27, px + (px - 24) * 0.1, 35], lt, 0.5, 0.4);
    }
  }
  if (H === "ponytail" && !front) {
    for (const o of [-1.4, 0, 1.4]) curve([24 + o, 11, 24 + o * 1.6, 24, 24 + o * 0.4, 34.6], o === 0 ? lt : dk, 0.55, 0.5);
  }
  if (H === "bun") {
    x.globalAlpha = 0.55;
    x.strokeStyle = dk;
    x.lineWidth = 0.6;
    x.beginPath();
    x.arc(24, 3.4, 3.4, 0.4, Math.PI * 1.6);
    x.stroke();
    x.beginPath();
    x.arc(24.4, 3.6, 1.6, Math.PI * 0.8, Math.PI * 2.2);
    x.stroke();
  }
  if (H === "curly" || H === "afro") {
    const pts = H === "afro"
      ? (front ? [[12, 6], [17, 2], [24, 0.4], [31, 2], [36, 6], [10, 12], [38, 12], [9.6, 18], [38.4, 18]] : [[14, 5], [20, 1.6], [28, 1.6], [34, 5], [11, 12], [37, 12], [16, 10], [24, 6], [32, 10], [18, 18], [30, 18], [24, 14], [12, 20], [36, 20], [24, 22]])
      : (front ? [[14.6, 8.4], [19.6, 4.6], [25.6, 3.8], [31.6, 7], [35, 12.8], [13, 13.4]] : [[15, 19], [33, 19], [19, 22.5], [29, 22.5], [24, 23.4], [19.6, 4.6], [25.6, 3.8]]);
    x.lineWidth = 0.6;
    for (const [cx, cy] of pts) {
      x.globalAlpha = 0.6;
      x.strokeStyle = dk;
      x.beginPath();
      x.arc(cx, cy + 0.4, 2.2, Math.PI * 0.1, Math.PI * 1.2);
      x.stroke();
      x.globalAlpha = 0.5;
      x.strokeStyle = lt;
      x.beginPath();
      x.arc(cx - 0.4, cy - 0.6, 1.4, Math.PI * 1.1, Math.PI * 1.8);
      x.stroke();
    }
  }
  if (H === "buzz") {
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
    x.lineWidth = 0.7;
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
      x.lineWidth = 0.7;
      x.beginPath();
      x.moveTo(24 + s * 1.6, 7);
      x.quadraticCurveTo(24 + s * 7.6, 9, 24 + s * 9, 15.4);
      x.stroke();
      x.lineWidth = 0.9;
      x.beginPath();
      x.moveTo(24 + s * 0.6, 6.4);
      x.quadraticCurveTo(24 + s * 2.2, 11, 24 + s * 5.4, 12.4);
      x.quadraticCurveTo(24 + s * 8.6, 13.6, 24 + s * 10.6, 18.2);
      x.stroke();
    }
    line(x, [24, 4.6, 24, 8.4], dark, 0.9);
  } else {
    // strands combed back
    x.strokeStyle = dark;
    x.lineWidth = 0.7;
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
const HATS = ["cap", "fez", "beanie", "headphones", "beret", "headband", "hijab", "flowers"];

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
const CROPS = { head: [10, -1.5, 28, 28], upper: [4, 12, 40, 48], legs: [5, 58, 38, 54], full: [-4, -6, 56, 118] };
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
