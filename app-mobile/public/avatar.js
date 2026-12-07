// EUROXPRO'27 app — dressable hall avatars.
// A look is a handful of choices from fixed lists (kept in step with LOOK in
// lib/api.js), drawn here as small sprites: standing, two walking frames and
// a seated bust, each from the front and from behind. Sprites are cached, so
// a full hall draws each look once.

export const LOOK_OPTIONS = {
  top: ["tee", "suit", "hoodie", "dress", "kaftan", "jersey"],
  color: ["#720000", "#b01c1c", "#e8938c", "#f7e5d0", "#f2f2f2", "#1c1c1e", "#1f3a5f", "#2f6db0", "#127c74", "#6b7d2a", "#d9a21b", "#8e6bbf"],
  pants: ["#1c1c1e", "#2f4a77", "#c9b79c", "#6d6d72", "#720000", "#f2f2f2"],
  acc: ["none", "cap", "fez", "beanie", "glasses", "headphones", "tulip"],
  skin: ["#f5d0b5", "#e8b894", "#d09a6e", "#a86f45", "#7a4a2a", "#4f2f1b"],
  hair: ["short", "long", "bun", "curly", "none"],
  hc: ["#1c1410", "#4a2c17", "#8a5a2b", "#c99a4b", "#b9b9b9", "#7a1c1c"],
};

// The organizing committee's default: bordeaux "CC" jersey.
export const TEAM_LOOK = { top: "jersey", color: 0, pants: 0, acc: "none", skin: 1, hair: "short", hc: 1 };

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
  if (fallback) return fallback;
  let h = hash(p?.id || p?.name);
  const pick = (n) => {
    const r = h % n;
    h = Math.floor(h / n) ^ ((h << 7) >>> 0);
    h >>>= 0;
    return r;
  };
  const tops = ["tee", "tee", "hoodie", "suit", "jersey", "dress", "tee", "hoodie"];
  const accs = ["none", "none", "none", "none", "glasses", "cap", "headphones", "beanie"];
  return normalize({
    top: tops[pick(tops.length)],
    color: pick(LOOK_OPTIONS.color.length),
    pants: pick(4),
    acc: accs[pick(accs.length)],
    skin: pick(LOOK_OPTIONS.skin.length),
    hair: LOOK_OPTIONS.hair[pick(4)],
    hc: pick(LOOK_OPTIONS.hc.length),
  });
}

export function normalize(v) {
  const o = LOOK_OPTIONS;
  const idx = (k) => (Number.isInteger(v?.[k]) && v[k] >= 0 && v[k] < o[k].length ? v[k] : 0);
  return {
    top: o.top.includes(v?.top) ? v.top : "tee",
    color: idx("color"),
    pants: idx("pants"),
    acc: o.acc.includes(v?.acc) ? v.acc : "none",
    skin: idx("skin"),
    hair: o.hair.includes(v?.hair) ? v.hair : "short",
    hc: idx("hc"),
  };
}
const lookKey = (l) => [l.top, l.color, l.pants, l.acc, l.skin, l.hair, l.hc].join(".");

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
const light = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 170;
};

// Logical box of a standing figure; the seated bust is its top BUST_H.
export const FIG_W = 48;
export const FIG_H = 112;
export const BUST_H = 58;
export const HEAD = { x: 24, y: 16, r: 11 };

function rr(x, X, Y, w, h, r) {
  x.beginPath();
  x.moveTo(X + r, Y);
  x.arcTo(X + w, Y, X + w, Y + h, r);
  x.arcTo(X + w, Y + h, X, Y + h, r);
  x.arcTo(X, Y + h, X, Y, r);
  x.arcTo(X, Y, X + w, Y, r);
  x.closePath();
}

// Draws one figure into ctx in the 48 x 112 box.
// pose: "stand" | "walk1" | "walk2"; view: "front" | "back".
function drawFigure(x, look, pose, view, { badge = "", accOnly = false } = {}) {
  const O = LOOK_OPTIONS;
  const top = O.color[look.color];
  const pants = O.pants[look.pants];
  const skin = O.skin[look.skin];
  const hair = O.hc[look.hc];
  const front = view === "front";
  const step = pose === "walk1" ? 1 : pose === "walk2" ? -1 : 0;
  const outline = "rgba(12,12,12,0.38)";
  x.lineJoin = "round";
  x.lineCap = "round";

  if (!accOnly) {
    // legs and shoes
    const legs = look.top === "dress" || look.top === "kaftan" ? skin : pants;
    for (const side of [-1, 1]) {
      const swing = step * side * 4;
      const lx = 24 + side * 5.5;
      x.strokeStyle = shade(legs, -0.1);
      x.lineWidth = 9;
      x.beginPath();
      x.moveTo(lx, 64);
      x.lineTo(lx + swing, 104);
      x.stroke();
      x.fillStyle = "#1c1c1e";
      rr(x, lx + swing - 5.5, 102, 11, 7, 3);
      x.fill();
    }
    // arms behind the body when seen from the back
    const arm = (side) => {
      const swing = -step * side * 5;
      const sx = 24 + side * 14.5;
      const sleeve = look.top === "tee" || look.top === "jersey" || look.top === "dress" ? 44 : 60;
      x.lineWidth = 7.5;
      x.strokeStyle = shade(top, -0.12);
      x.beginPath();
      x.moveTo(sx, 32);
      x.lineTo(sx + side * 1.5 + swing * ((sleeve - 32) / 30), sleeve);
      x.stroke();
      x.strokeStyle = skin;
      x.lineWidth = 6.5;
      x.beginPath();
      x.moveTo(sx + side * 1.5 + swing * ((sleeve - 32) / 30), sleeve);
      x.lineTo(sx + side * 2 + swing, 64);
      x.stroke();
    };
    arm(-1);
    arm(1);
    // torso
    const g = x.createLinearGradient(0, 28, 0, 70);
    g.addColorStop(0, shade(top, 0.08));
    g.addColorStop(1, shade(top, -0.22));
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(10, 34);
    x.quadraticCurveTo(10, 27, 18, 27);
    x.lineTo(30, 27);
    x.quadraticCurveTo(38, 27, 38, 34);
    if (look.top === "dress") {
      x.lineTo(35, 56);
      x.lineTo(42, 90);
      x.lineTo(6, 90);
      x.lineTo(13, 56);
    } else if (look.top === "kaftan") {
      x.lineTo(39, 100);
      x.lineTo(9, 100);
    } else {
      x.lineTo(37, 68);
      x.lineTo(11, 68);
    }
    x.closePath();
    x.fill();
    x.strokeStyle = outline;
    x.lineWidth = 1.2;
    x.stroke();
    // details
    const ink = light(top) ? "rgba(12,12,12,0.55)" : "rgba(251,250,244,0.85)";
    if (look.top === "suit" && front) {
      x.fillStyle = "#fbfaf4";
      x.beginPath();
      x.moveTo(19, 27);
      x.lineTo(29, 27);
      x.lineTo(24, 46);
      x.closePath();
      x.fill();
      x.fillStyle = top === "#720000" || top === "#b01c1c" ? "#1c1c1e" : "#720000";
      x.beginPath();
      x.moveTo(23, 29);
      x.lineTo(25, 29);
      x.lineTo(26, 42);
      x.lineTo(24, 45);
      x.lineTo(22, 42);
      x.closePath();
      x.fill();
    }
    if (look.top === "suit" && !front) {
      x.strokeStyle = "rgba(12,12,12,0.25)";
      x.beginPath();
      x.moveTo(24, 50);
      x.lineTo(24, 68);
      x.stroke();
    }
    if (look.top === "hoodie") {
      if (front) {
        x.strokeStyle = ink;
        x.lineWidth = 1.4;
        x.beginPath();
        x.moveTo(21, 29);
        x.lineTo(20.5, 40);
        x.moveTo(27, 29);
        x.lineTo(27.5, 40);
        x.stroke();
        x.fillStyle = shade(top, -0.3);
        rr(x, 16, 52, 16, 9, 3);
        x.fill();
      } else {
        x.fillStyle = shade(top, -0.18);
        x.beginPath();
        x.ellipse(24, 33, 10, 7, 0, 0, Math.PI * 2);
        x.fill();
      }
    }
    if (look.top === "kaftan") {
      x.strokeStyle = "#d9a21b";
      x.lineWidth = 2;
      x.beginPath();
      if (front) {
        x.moveTo(24, 28);
        x.lineTo(24, 99);
      }
      x.moveTo(10, 97);
      x.lineTo(38, 97);
      x.stroke();
      x.fillStyle = "#d9a21b";
      for (let yy = 40; yy < 95; yy += 14) {
        x.beginPath();
        x.arc(front ? 18 : 24, yy, 1.6, 0, Math.PI * 2);
        x.fill();
      }
    }
    if (look.top === "jersey") {
      x.fillStyle = ink;
      x.fillRect(10.5, 36, 27, 2.4);
      x.textAlign = "center";
      x.textBaseline = "middle";
      if (!front) {
        x.font = "800 15px Montserrat, system-ui, sans-serif";
        x.fillText(badge || "27", 24, 52);
      } else {
        x.font = "800 7px Montserrat, system-ui, sans-serif";
        x.fillText(badge || "27", 30, 44);
      }
    }
    if (look.top === "tee" && front) {
      x.fillStyle = ink;
      x.beginPath();
      x.arc(24, 44, 3.2, 0, Math.PI * 2);
      x.fill();
    }
    if (look.top === "dress") {
      x.strokeStyle = ink;
      x.lineWidth = 1.2;
      x.beginPath();
      x.moveTo(13, 56);
      x.lineTo(35, 56);
      x.stroke();
    }
    // neck and head
    x.fillStyle = shade(skin, -0.1);
    x.fillRect(20.5, 24, 7, 5);
    const hg = x.createRadialGradient(20, 11, 2, 24, 16, 12);
    hg.addColorStop(0, shade(skin, 0.18));
    hg.addColorStop(1, shade(skin, -0.12));
    x.fillStyle = hg;
    x.beginPath();
    x.arc(HEAD.x, HEAD.y, HEAD.r, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = outline;
    x.lineWidth = 1.1;
    x.stroke();
    // hair
    x.fillStyle = hair;
    const H = look.hair;
    if (H === "long") {
      x.beginPath();
      if (front) {
        x.moveTo(13, 14);
        x.quadraticCurveTo(12, 34, 15, 36);
        x.lineTo(19, 34);
        x.lineTo(18, 14);
        x.moveTo(35, 14);
        x.quadraticCurveTo(36, 34, 33, 36);
        x.lineTo(29, 34);
        x.lineTo(30, 14);
      } else {
        x.moveTo(13, 14);
        x.quadraticCurveTo(11, 38, 17, 38);
        x.lineTo(31, 38);
        x.quadraticCurveTo(37, 38, 35, 14);
      }
      x.fill();
    }
    if (H !== "none") {
      x.beginPath();
      if (front) {
        x.arc(24, 15, 11.4, Math.PI * 1.02, Math.PI * 1.98);
        x.quadraticCurveTo(28, 9, 18, 11);
        x.quadraticCurveTo(14, 12, 12.6, 15);
      } else {
        x.arc(24, 16, 11.5, Math.PI * 0.92, Math.PI * 2.08);
        x.quadraticCurveTo(24, 24, 12.6, 18);
      }
      x.closePath();
      x.fill();
      if (H === "bun") {
        x.beginPath();
        x.arc(24, 3.5, 5, 0, Math.PI * 2);
        x.fill();
      }
      if (H === "curly") {
        for (const [cx, cy] of [[15, 8], [20, 4.5], [26, 4], [32, 7.5], [35, 13], [13, 13]]) {
          x.beginPath();
          x.arc(cx, cy, 4, 0, Math.PI * 2);
          x.fill();
        }
      }
    }
    // face
    if (front) {
      x.fillStyle = "#1c1c1e";
      x.beginPath();
      x.arc(20, 17, 1.3, 0, Math.PI * 2);
      x.arc(28, 17, 1.3, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = "rgba(12,12,12,0.6)";
      x.lineWidth = 1.1;
      x.beginPath();
      x.arc(24, 20, 3.2, Math.PI * 0.2, Math.PI * 0.8);
      x.stroke();
    }
  }
  drawAcc(x, look, front);
}

function drawAcc(x, look, front) {
  const top = LOOK_OPTIONS.color[look.color];
  switch (look.acc) {
    case "cap":
      x.fillStyle = "#720000";
      x.beginPath();
      x.arc(24, 12, 11.6, Math.PI, Math.PI * 2);
      x.closePath();
      x.fill();
      x.fillStyle = "#5a0000";
      if (front) {
        x.beginPath();
        x.ellipse(24, 12, 14, 3, 0, 0, Math.PI * 2);
        x.fill();
      } else {
        x.fillRect(18, 10, 12, 2.4);
      }
      x.fillStyle = "#f7e5d0";
      x.beginPath();
      x.arc(24, 6, 1.6, 0, Math.PI * 2);
      x.fill();
      break;
    case "fez":
      x.fillStyle = "#b01c1c";
      x.beginPath();
      x.moveTo(15.5, 8.5);
      x.lineTo(17.5, -2.5 + 3);
      x.lineTo(30.5, -2.5 + 3);
      x.lineTo(32.5, 8.5);
      x.closePath();
      x.fill();
      x.strokeStyle = "rgba(12,12,12,0.4)";
      x.lineWidth = 1;
      x.stroke();
      x.strokeStyle = "#1c1c1e";
      x.lineWidth = 1.4;
      x.beginPath();
      x.moveTo(24, 0.8);
      x.quadraticCurveTo(31, 1.5, 31.5, 9);
      x.stroke();
      break;
    case "beanie":
      x.fillStyle = top;
      x.beginPath();
      x.arc(24, 13, 11.8, Math.PI, Math.PI * 2);
      x.closePath();
      x.fill();
      x.fillStyle = shade(top, -0.25);
      x.fillRect(12, 10, 24, 4.5);
      x.fillStyle = shade(top, 0.3);
      x.beginPath();
      x.arc(24, 1.8, 3, 0, Math.PI * 2);
      x.fill();
      break;
    case "glasses":
      x.fillStyle = "#1c1c1e";
      if (front) {
        rr(x, 15.5, 14, 7.5, 5, 2);
        x.fill();
        rr(x, 25, 14, 7.5, 5, 2);
        x.fill();
        x.fillRect(22, 15, 4, 1.4);
      } else {
        x.fillRect(12.5, 15, 23, 1.6);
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
      x.strokeStyle = "#127c74";
      x.lineWidth = 1.4;
      x.beginPath();
      x.moveTo(cx, cy + 3);
      x.lineTo(cx, cy + 7);
      x.stroke();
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
  if (accOnly && (look.acc === "none" || look.acc === "glasses" || look.acc === "tulip")) return null;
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

// Big preview for the dressing room.
export function drawPreview(canvas, look, view = "front", pose = "stand") {
  const x = canvas.getContext("2d");
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || 160, h = canvas.clientHeight || 260;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, w, h);
  const k = Math.min(w / (FIG_W + 8), (h - 16) / (FIG_H + 8));
  x.save();
  x.fillStyle = "rgba(12,12,12,0.18)";
  x.beginPath();
  x.ellipse(w / 2, h - 12, 20 * k * 0.6, 4 * k * 0.6, 0, 0, Math.PI * 2);
  x.fill();
  x.translate(w / 2 - (FIG_W * k) / 2, h - 12 - FIG_H * k + 2 * k);
  x.scale(k, k);
  drawFigure(x, look, pose, view, {});
  x.restore();
}
