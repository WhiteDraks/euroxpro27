// EUROXPRO'27 app — the plenary hall as a small 3D scene.
// Turns all the way round, people can stand up and walk the floor and the
// steps, dressed avatars, chat bubbles over heads, CC Delight in a reserved
// front row and whatever the organizers put on the big screen.
// 600 seats in a raked, fan-shaped auditorium facing a stage and screen.
// Everyone who has the app open takes a seat, people from the same country
// sit together, and seats stay put between refreshes. Drawn on one canvas
// with a hand-rolled perspective projection (no 3D library), and only when
// something changes, so a full hall costs nothing while it sits still.

import { avatarSprite, lookFor, TEAM_LOOK, HEAD, FIG_H, BUST_H } from "./avatar.js";

export const SEATS = 600;

// ---- layout ---------------------------------------------------------------
// 15 rows of 26, 28 … 54 seats = 600. Each row is an arc around the stage,
// split into three blocks by two aisles, and a step higher than the one before.
const ROWS = 15;
const R0 = 9; // radius of the front row (metres)
const ROW_D = 0.95; // row depth
const ROW_H = 0.34; // rise per row
const PITCH = 0.62; // seat to seat along the row
const AISLE = 1.15; // aisle width

function buildSeats() {
  const seats = [];
  const rows = [];
  for (let r = 0; r < ROWS; r++) {
    const n = 26 + 2 * r;
    const side = Math.round(n * 0.3);
    const blocks = [side, n - 2 * side, side];
    const R = R0 + r * ROW_D;
    const y = r * ROW_H;
    const len = n * PITCH + 2 * AISLE;
    let s = -len / 2 + PITCH / 2;
    const row = { r, R, y, span: len / R / 2 + 0.03, aisles: [], seats: [] };
    let num = 0;
    blocks.forEach((count, b) => {
      for (let i = 0; i < count; i++) {
        const th = s / R;
        const seat = { i: seats.length, row: r, num: ++num, th, R, y, x: R * Math.sin(th), z: R * Math.cos(th), block: b };
        seats.push(seat);
        row.seats.push(seat);
        s += PITCH;
      }
      if (b < 2) {
        row.aisles.push((s - PITCH / 2 + AISLE / 2) / R);
        s += AISLE;
      }
    });
    rows.push(row);
  }
  // Fill order for newcomers with no compatriots yet: front and centre first.
  const priority = seats.slice().sort((a, b) => a.row * 1.6 + Math.abs(a.th) * a.R * 0.35 - (b.row * 1.6 + Math.abs(b.th) * b.R * 0.35));
  return { seats, rows, priority };
}
const LAYOUT = buildSeats();

// ---- the reserved CC Delight row, on the floor in front of row 1 -------------
const TEAM_R = 7.65;
const TEAM_PITCH = 0.7;
function teamSeats(n) {
  // centre first, then right, left, right …
  const out = [];
  for (let i = 0; i < n; i++) {
    const k = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2);
    const th = (k * TEAM_PITCH) / TEAM_R;
    out.push({ i, th, R: TEAM_R, y: 0, x: TEAM_R * Math.sin(th), z: TEAM_R * Math.cos(th) });
  }
  return out;
}

// ---- where people can walk: the floor in front of the seats and every step ---
const PIT_IN = 6.5;
const RI0 = R0 - 0.55;
const RO_LAST = LAYOUT.rows[ROWS - 1].R + 0.4;
const levelAt = (R) => (R < RI0 ? -1 : Math.min(ROWS - 1, Math.floor((R - RI0) / ROW_D)));
const heightAt = (R) => {
  const l = levelAt(R);
  return l < 0 ? 0 : LAYOUT.rows[l].y;
};
const spanAt = (R) => {
  const l = levelAt(R);
  return l < 0 ? 1.18 : LAYOUT.rows[l].span - 0.03;
};
function clampWalk(x, z) {
  let R = Math.hypot(x, z);
  let th = Math.atan2(x, z);
  R = Math.max(PIT_IN, Math.min(RO_LAST - 0.15, R));
  const sp = spanAt(R);
  th = Math.max(-sp, Math.min(sp, th));
  return [R * Math.sin(th), R * Math.cos(th)];
}
const WALK_SPEED = 2.6; // metres per second
const STAND_H = FIG_H / BUST_H; // a standing figure is this many "busts" tall

// ---- colours ----------------------------------------------------------------
const THEMES = {
  dark: {
    sky: ["#2a0606", "#150909", "#0c0c0c"],
    floor: "#141010",
    wall: "#1a0c0c",
    pit: "rgba(114,0,0,0.28)",
    tread: (r) => `rgb(${34 - r * 0.6},${24 - r * 0.5},${24 - r * 0.5})`,
    riser: "#0a0808",
    edge: "rgba(232,147,140,0.16)",
    seat: "#720000",
    seatTop: "rgba(232,147,140,0.5)",
    seatFront: "#5a0000",
    cushion: "#420000",
    stageTop: "#1c1a1a",
    stageEdge: "#720000",
    stageFront: "#0f0d0d",
    aisleLight: "rgba(247,229,208,0.85)",
    beam: "rgba(247,229,208,0.07)",
    outline: "rgba(12,12,12,0.55)",
    label: "#fbfaf4",
    labelBg: "rgba(12,12,12,0.66)",
  },
  light: {
    sky: ["#f7e5d0", "#f3e4d2", "#fbfaf4"],
    floor: "#ecdcc8",
    wall: "#efd9c0",
    pit: "rgba(114,0,0,0.12)",
    tread: (r) => `rgb(${232 - r * 0.8},${216 - r * 0.8},${197 - r * 0.8})`,
    riser: "#cdb79c",
    edge: "rgba(114,0,0,0.18)",
    seat: "#720000",
    seatTop: "rgba(251,250,244,0.55)",
    seatFront: "#8e1212",
    cushion: "#5a0000",
    stageTop: "#2a2626",
    stageEdge: "#720000",
    stageFront: "#0c0c0c",
    aisleLight: "rgba(176,28,28,0.75)",
    beam: "rgba(255,255,255,0.22)",
    outline: "rgba(12,12,12,0.4)",
    label: "#fbfaf4",
    labelBg: "rgba(12,12,12,0.72)",
  },
};
const isDark = () => {
  const th = document.documentElement.dataset.theme;
  return th === "dark" || (th !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
};

const TAU = Math.PI * 2;

// ---- the scene ----------------------------------------------------------------
export function createHall3D({ container, meId, groupOf, labels, onPick, onMove, onWalkChange }) {
  const canvas = document.createElement("canvas");
  canvas.className = "hall3d-canvas";
  canvas.setAttribute("aria-hidden", "true");
  container.prepend(canvas);
  const ctx = canvas.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const logo = new Image();
  let theme = THEMES[isDark() ? "dark" : "light"];
  logo.onload = () => request();
  logo.src = "/brand/logo-on-dark.webp";
  const photos = new Map(); // url -> Image (loaded only when zoomed in)

  // seat index -> person id; person id -> { p, look, seat, born, group }
  const occupant = new Array(SEATS).fill(null);
  const people = new Map();
  // CC Delight: [{ m, look, seat }] and account id -> entry
  let team = [];
  const teamByUid = new Map();
  // people standing up: id -> { x, z, y, tx, tz, moving, phase }
  const walkers = new Map();
  // chat bubbles: id -> { text, until }
  const bubbles = new Map();
  let focusGroup = null;
  let selected = null;

  // the big screen
  let screen = { kind: "default", v: 0, caption: "" };
  let screenImg = null;
  let video = null;
  let videoTimer = 0;

  // Camera orbits a point in the middle of the seating, all the way round.
  const DEF = { yaw: 0.32, pitch: 0.52, dist: 46, tx: 0, ty: 1.6, tz: 12.5, ox: 0, oy: 0 };
  const cam = { ...DEF };
  let touched = false;
  let anim = null; // { from, to, t0, dur, ease }
  let W = 0, H = 0, dpr = 1, focal = 1;
  let basis = null;
  let hits = []; // [{ id, x, y, r, d }] from the last frame
  let raf = 0;
  let lastT = 0;

  const OUTLINE = (() => {
    const last = LAYOUT.rows[ROWS - 1], first = LAYOUT.rows[0];
    const pts = [[-6.6, 9.6, -3.7], [6.6, 9.6, -3.7], [0, 0, 6]];
    for (const row of [first, last]) for (const a of [-row.span, 0, row.span]) pts.push([(row.R + 0.4) * Math.sin(a), row.y + 1.4, (row.R + 0.4) * Math.cos(a)]);
    return pts;
  })();
  function fitDist() {
    const portrait = W < H;
    DEF.pitch = portrait ? 0.92 : 0.56;
    DEF.yaw = portrait ? 0.98 : 0.3;
    DEF.tz = portrait ? 10 : 11.5;
    const keep = { ...cam };
    Object.assign(cam, { yaw: DEF.yaw, pitch: DEF.pitch, tx: DEF.tx, ty: DEF.ty, tz: DEF.tz, dist: 40, ox: 0, oy: 0 });
    for (let k = 0; k < 5; k++) {
      setBasis();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const [x, y, z] of OUTLINE) {
        const p = proj(x, y, z);
        if (!p) continue;
        x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
      }
      const k2 = Math.max((x1 - x0) / (W * 0.9), (y1 - y0) / ((H - 60) * 0.88));
      cam.dist *= k2;
      cam.ox -= ((x0 + x1) / 2 - W / 2) / W / k2;
      cam.oy -= ((y0 + y1) / 2 - (H + 50) / 2) / H / k2;
    }
    const out = { dist: cam.dist, ox: cam.ox, oy: cam.oy };
    Object.assign(cam, keep);
    return out;
  }

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = w;
    H = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    focal = Math.min(w, h * 1.25) * 0.98;
    Object.assign(DEF, fitDist());
    if (!anim && !touched) Object.assign(cam, DEF);
    request();
  }

  function setBasis() {
    const cp = Math.cos(cam.pitch);
    const cx = cam.tx + cam.dist * Math.sin(cam.yaw) * cp;
    const cy = cam.ty + cam.dist * Math.sin(cam.pitch);
    const cz = cam.tz + cam.dist * Math.cos(cam.yaw) * cp;
    let fx = cam.tx - cx, fy = cam.ty - cy, fz = cam.tz - cz;
    const fl = Math.hypot(fx, fy, fz);
    fx /= fl; fy /= fl; fz /= fl;
    let rx = -fz, rz = fx;
    const rl = Math.hypot(rx, rz);
    rx /= rl; rz /= rl;
    const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
    basis = { cx, cy, cz, fx, fy, fz, rx, rz, ux, uy, uz };
  }
  function proj(x, y, z) {
    const b = basis;
    const vx = x - b.cx, vy = y - b.cy, vz = z - b.cz;
    const d = vx * b.fx + vy * b.fy + vz * b.fz;
    if (d < 0.5) return null;
    const s = focal / d;
    return { x: W / 2 + cam.ox * W + (vx * b.rx + vz * b.rz) * s, y: H * 0.5 + cam.oy * H - (vx * b.ux + vy * b.uy + vz * b.uz) * s, d, s };
  }
  const depth = (x, y, z) => (x - basis.cx) * basis.fx + (y - basis.cy) * basis.fy + (z - basis.cz) * basis.fz;
  // A point on screen -> the walkable surface under it (floor or a step).
  function pickFloor(sx, sy) {
    setBasis();
    const b = basis;
    const a = (sx - (W / 2 + cam.ox * W)) / focal, c = -(sy - (H * 0.5 + cam.oy * H)) / focal;
    const dx = b.fx + b.rx * a + b.ux * c, dy = b.fy + b.uy * c, dz = b.fz + b.rz * a + b.uz * c;
    if (Math.abs(dy) < 1e-6) return null;
    let best = null;
    const level = (Y, r0, r1, span) => {
      const t = (Y - b.cy) / dy;
      if (t <= 0) return;
      const x = b.cx + dx * t, z = b.cz + dz * t;
      const R = Math.hypot(x, z), th = Math.atan2(x, z);
      if (R < r0 || R > r1 || Math.abs(th) > span) return;
      if (!best || t < best.t) best = { t, x, z };
    };
    // the floor in front of the seats; a tap on the stage walks to its edge
    level(0, 2, RI0, 1.22);
    LAYOUT.rows.forEach((row, r) => level(row.y, row.R - 0.55, r < ROWS - 1 ? LAYOUT.rows[r + 1].R - 0.55 : RO_LAST, row.span));
    return best;
  }

  function poly(pts) {
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
  }
  function arcPts(R, y, a0, a1, n = 26, zOff = 0) {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      const p = proj(R * Math.sin(a), y, R * Math.cos(a) + zOff);
      if (!p) return null;
      out.push(p);
    }
    return out;
  }
  function fillPoly(pts, style) {
    if (!pts || pts.some((p) => !p)) return;
    ctx.beginPath();
    poly(pts);
    ctx.fillStyle = style;
    ctx.fill();
  }

  // ---- drawing ----
  function drawRoom() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, theme.sky[0]);
    g.addColorStop(0.55, theme.sky[1]);
    g.addColorStop(1, theme.sky[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Back wall only while the camera is in front of it: from behind the
    // stage the wall is cut away, like a doll's house.
    if (basis.cz > -4.2) {
      const wg = proj(0, 0, -4.2), wt = proj(0, 22, -4.2);
      if (wg && wt) {
        const g2 = ctx.createLinearGradient(0, wt.y, 0, wg.y);
        g2.addColorStop(0, theme.sky[0]);
        g2.addColorStop(1, theme.wall);
        fillPoly([proj(-60, 22, -4.2), proj(60, 22, -4.2), proj(60, 0, -4.2), proj(-60, 0, -4.2)], g2);
      }
    }
    // floor, in slices so a camera standing on it never sees it vanish
    for (const [z0, z1] of [[-60, -4.2], [-4.2, 30], [30, 90]]) {
      const c = [proj(-70, 0, z0), proj(70, 0, z0), proj(70, 0, z1), proj(-70, 0, z1)];
      if (c.every(Boolean)) fillPoly(c, theme.floor);
    }
    const a = 1.25;
    const outer = arcPts(R0 - 0.55, 0.002, -a, a);
    const inner = arcPts(6.2, 0.002, a, -a);
    if (outer && inner) fillPoly(outer.concat(inner), theme.pit);
  }

  // What the big screen shows, in a 1600 x 900 box.
  function drawScreenContent(VW, VH) {
    const sg = ctx.createLinearGradient(0, 0, VW, VH);
    sg.addColorStop(0, "#5a0000");
    sg.addColorStop(0.55, "#720000");
    sg.addColorStop(1, "#2a0000");
    const media = screen.kind === "image" ? screenImg : screen.kind === "video" ? video : null;
    const mw = media ? media.naturalWidth || media.videoWidth : 0;
    const mh = media ? media.naturalHeight || media.videoHeight : 0;
    const ready = media && mw && mh && (screen.kind !== "video" || video.readyState >= 2);
    if (ready) {
      ctx.fillStyle = "#0c0c0c";
      ctx.fillRect(0, 0, VW, VH);
      const k = Math.min(VW / mw, VH / mh);
      try {
        ctx.drawImage(media, (VW - mw * k) / 2, (VH - mh * k) / 2, mw * k, mh * k);
      } catch {}
    } else {
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, VW, VH);
      const rg = ctx.createRadialGradient(VW * 0.5, VH * 0.4, 0, VW * 0.5, VH * 0.4, VW * 0.55);
      rg.addColorStop(0, "rgba(247,229,208,0.18)");
      rg.addColorStop(1, "rgba(247,229,208,0)");
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, VW, VH);
      if (logo.complete && logo.naturalWidth) {
        const lw = 1040, lh = (lw * logo.naturalHeight) / logo.naturalWidth;
        ctx.drawImage(logo, (VW - lw) / 2, VH * 0.42 - lh / 2, lw, lh);
      } else {
        ctx.fillStyle = "#fbfaf4";
        ctx.font = "800 210px Montserrat, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("EUROXPRO'27", VW / 2, VH * 0.42);
      }
      ctx.fillStyle = "rgba(247,229,208,0.85)";
      ctx.font = "600 58px Montserrat, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(labels.screen, VW / 2, VH * 0.8);
    }
    if (screen.caption) {
      ctx.fillStyle = "rgba(12,12,12,0.72)";
      ctx.fillRect(0, VH - 120, VW, 120);
      ctx.fillStyle = "#fbfaf4";
      ctx.font = "700 62px Montserrat, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(screen.caption, VW / 2, VH - 60, VW - 80);
    }
  }

  function drawStage() {
    const a = 1.22, R = 6, top = 0.9, back = -3.4;
    const bx = R * Math.sin(a);
    const front = arcPts(R, top, -a, a, 30);
    const frontLow = arcPts(R, 0, a, -a, 30);
    if (!front || !frontLow) return;
    // the screen (16:9) behind the stage, cut away when looking from behind it
    const sx = 6.4, sy0 = 2.2, sy1 = 9.4, sz = -3.7;
    const p00 = proj(-sx, sy1, sz), p10 = proj(sx, sy1, sz), p01 = proj(-sx, sy0, sz), p11 = proj(sx, sy0, sz);
    if (basis.cz > sz + 0.3 && p00 && p10 && p01 && p11) {
      ctx.save();
      ctx.shadowColor = "rgba(176,28,28,0.55)";
      ctx.shadowBlur = 40 * (p10.s / 14);
      fillPoly([proj(-sx - 0.25, sy1 + 0.25, sz), proj(sx + 0.25, sy1 + 0.25, sz), proj(sx + 0.25, sy0 - 0.25, sz), proj(-sx - 0.25, sy0 - 0.25, sz)], "#0c0c0c");
      ctx.restore();
      ctx.save();
      const VW = 1600, VH = 900;
      ctx.setTransform(((p10.x - p00.x) / VW) * dpr, ((p10.y - p00.y) / VW) * dpr, ((p01.x - p00.x) / VH) * dpr, ((p01.y - p00.y) / VH) * dpr, p00.x * dpr, p00.y * dpr);
      ctx.beginPath();
      ctx.rect(0, 0, VW, VH);
      ctx.clip();
      drawScreenContent(VW, VH);
      ctx.restore();
    }
    fillPoly(front.concat(frontLow), theme.stageFront);
    const topPts = front.concat([proj(bx, top, back), proj(-bx, top, back)]);
    fillPoly(topPts, theme.stageTop);
    ctx.beginPath();
    poly(front);
    ctx.strokeStyle = theme.stageEdge;
    ctx.lineWidth = Math.max(1, front[15].s * 0.08);
    ctx.stroke();
    const lx = 2.6, lz = 1.4, lw = 0.45, lh = 1.15;
    const L = (x, y, z) => proj(lx + x, top + y, lz + z);
    fillPoly([L(-lw, 0, lw), L(lw, 0, lw), L(lw, lh, lw), L(-lw, lh, lw)], "#720000");
    fillPoly([L(-lw, lh, lw), L(lw, lh, lw), L(lw, lh, -lw), L(-lw, lh, -lw)], "#8e1212");
  }

  function drawBeams() {
    if (basis.cz < 0) return;
    ctx.save();
    ctx.globalCompositeOperation = isDarkNow ? "lighter" : "source-over";
    for (const bx of [-4.5, 0, 4.5]) {
      const src = proj(bx * 0.6, 12, 2);
      const l = proj(bx - 1.6, 0.92, 2.6), r = proj(bx + 1.6, 0.92, 2.6);
      if (!src || !l || !r) continue;
      const g = ctx.createLinearGradient(src.x, src.y, (l.x + r.x) / 2, l.y);
      g.addColorStop(0, "rgba(247,229,208,0)");
      g.addColorStop(1, theme.beam);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(src.x, src.y);
      ctx.lineTo(l.x, l.y);
      ctx.lineTo(r.x, r.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Stepped side ends and the back of the seating block, seen when the
  // camera goes round the side or behind.
  function drawRowEnds(row) {
    if (!row.r) return;
    const Ri = row.R - 0.55, Ro = row.R + 0.4;
    for (const sgn of [-1, 1]) {
      const a = sgn * row.span;
      const px = row.R * Math.sin(a), pz = row.R * Math.cos(a);
      const nx = sgn * Math.cos(a), nz = -sgn * Math.sin(a);
      if (nx * (basis.cx - px) + nz * (basis.cz - pz) <= 0) continue;
      const sn = Math.sin(a), cs = Math.cos(a);
      fillPoly([proj(Ri * sn, 0, Ri * cs), proj(Ro * sn, 0, Ro * cs), proj(Ro * sn, row.y, Ro * cs), proj(Ri * sn, row.y, Ri * cs)], theme.riser);
    }
    if (row.r === ROWS - 1) {
      const n = 26;
      for (let i = 0; i < n; i++) {
        const a0 = -row.span + (2 * row.span * i) / n, a1 = -row.span + (2 * row.span * (i + 1)) / n;
        const am = (a0 + a1) / 2;
        if (Math.sin(am) * (basis.cx - Ro * Math.sin(am)) + Math.cos(am) * (basis.cz - Ro * Math.cos(am)) <= 0) continue;
        fillPoly([proj(Ro * Math.sin(a0), 0, Ro * Math.cos(a0)), proj(Ro * Math.sin(a1), 0, Ro * Math.cos(a1)), proj(Ro * Math.sin(a1), row.y, Ro * Math.cos(a1)), proj(Ro * Math.sin(a0), row.y, Ro * Math.cos(a0))], theme.riser);
      }
    }
  }

  let isDarkNow = isDark();
  let newHits = [];
  let labelsToDraw = [];
  let heads = new Map();
  let nowT = 0;

  // A person's photo on the head once it is big enough to see, with any hat
  // put back on top of it.
  function photoHead(rec, hx, hy, hr, x0, y0, unit, view) {
    if (!rec.p.photo || hr < 6) return;
    let img = photos.get(rec.p.photo);
    if (!img) {
      img = new Image();
      img.decoding = "async";
      img.onload = () => request();
      img.src = rec.p.photo;
      photos.set(rec.p.photo, img);
    }
    if (!img.complete || !img.naturalWidth) return;
    ctx.save();
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, TAU);
    ctx.clip();
    ctx.drawImage(img, hx - hr, hy - hr, hr * 2, hr * 2);
    ctx.restore();
    const hat = avatarSprite(rec.look, "stand", view, { accOnly: true });
    if (hat) ctx.drawImage(hat, x0, y0, (hat.width * unit) / 2, (hat.height * unit) / 2);
  }

  // Draws a figure with its feet (or seat) at `base`.
  // kind "bust" for someone seated, else "stand"/"walk1"/"walk2".
  function drawFigure(rec, base, kind, view, { dim = false, grow = 1 } = {}) {
    const bustH = base.s * 1.0 * grow;
    const logicalH = kind === "bust" ? BUST_H : FIG_H;
    const unit = bustH / BUST_H; // pixels per sprite unit
    const sprite = avatarSprite(rec.look, kind, view, { badge: rec.team ? "CC" : "" });
    const w = sprite.width * (unit / (kind === "bust" ? 1.25 : 2));
    const h = sprite.height * (unit / (kind === "bust" ? 1.25 : 2));
    const x0 = base.x - w / 2, y0 = base.y - h;
    if (base.x + w < 0 || base.x - w > W || base.y < -h || y0 > H) return;
    const mine = rec.p.id === meId;
    ctx.globalAlpha = dim ? 0.22 : 1;
    if (kind !== "bust") {
      ctx.fillStyle = "rgba(12,12,12,0.25)";
      ctx.beginPath();
      ctx.ellipse(base.x, base.y, w * 0.32, w * 0.09, 0, 0, TAU);
      ctx.fill();
    }
    ctx.drawImage(sprite, x0, y0, w, h);
    const pad = sprite.pad * unit;
    const hr = HEAD.r * unit;
    const hx = base.x, hy = y0 + pad + HEAD.y * unit;
    if (!dim) photoHead(rec, hx, hy, hr, x0, y0, unit, view);
    ctx.globalAlpha = 1;
    if (mine) {
      ctx.beginPath();
      ctx.arc(hx, hy, hr + 2.5, 0, TAU);
      ctx.strokeStyle = "#fbfaf4";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (rec.p.id === selected) {
      ctx.beginPath();
      ctx.arc(hx, hy, hr + 3, 0, TAU);
      ctx.strokeStyle = "#e8938c";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    if (dim) return;
    newHits.push({ id: rec.p.id, x: hx, y: y0 + h * 0.45, r: Math.max(10, Math.min(h * 0.55, w)), d: base.d });
    heads.set(rec.p.id, { x: hx, y: hy - hr, hr });
    const big = hr >= (rec.team ? 5 : 8.5);
    if (mine || rec.p.id === selected || big || bubbles.has(rec.p.id))
      labelsToDraw.push({ x: hx, y: hy - hr - 4, text: mine ? labels.you : rec.p.name.split(" ")[0], strong: mine || rec.p.id === selected, team: rec.team });
  }

  function viewFor(x, z, fx, fz) {
    return fx * (basis.cx - x) + fz * (basis.cz - z) > 0 ? "front" : "back";
  }

  function drawWalker(id) {
    const wk = walkers.get(id);
    const rec = recOf(id);
    if (!wk || !rec) return;
    const base = proj(wk.x, wk.y, wk.z);
    if (!base || base.d < 1.5) return;
    const kind = wk.moving ? (Math.floor(wk.phase) % 2 ? "walk1" : "walk2") : "stand";
    const view = wk.moving ? viewFor(wk.x, wk.z, wk.tx - wk.x, wk.tz - wk.z) : viewFor(wk.x, wk.z, -wk.x, -wk.z);
    const dim = focusGroup && rec.group !== focusGroup && id !== meId;
    drawFigure(rec, base, kind, view, { dim });
  }
  const recOf = (id) => people.get(id) || teamByUid.get(id) || null;

  function seatQuads(list) {
    const cush = new Path2D(), back = new Path2D(), tops = new Path2D();
    for (const s of list) {
      const sn = Math.sin(s.th), cs = Math.cos(s.th);
      const tx = cs * 0.24, tz = -sn * 0.24;
      const y = s.y + 0.45;
      const c1 = proj(s.x - sn * 0.2 - tx, y, s.z - cs * 0.2 - tz);
      const c2 = proj(s.x - sn * 0.2 + tx, y, s.z - cs * 0.2 + tz);
      const c3 = proj(s.x + sn * 0.22 + tx, y, s.z + cs * 0.22 + tz);
      const c4 = proj(s.x + sn * 0.22 - tx, y, s.z + cs * 0.22 - tz);
      const b1 = proj(s.x + sn * 0.22 - tx, y + 0.5, s.z + cs * 0.22 - tz);
      const b2 = proj(s.x + sn * 0.22 + tx, y + 0.5, s.z + cs * 0.22 + tz);
      if (!c1 || !c2 || !c3 || !c4 || !b1 || !b2) continue;
      if (Math.max(c1.x, c3.x, b1.x) < -20 || Math.min(c1.x, c3.x, b1.x) > W + 20) continue;
      cush.moveTo(c1.x, c1.y); cush.lineTo(c2.x, c2.y); cush.lineTo(c3.x, c3.y); cush.lineTo(c4.x, c4.y); cush.closePath();
      back.moveTo(c4.x, c4.y); back.lineTo(c3.x, c3.y); back.lineTo(b2.x, b2.y); back.lineTo(b1.x, b1.y); back.closePath();
      tops.moveTo(b1.x, b1.y); tops.lineTo(b2.x, b2.y);
    }
    return { cush, back, tops };
  }
  const seesSeat = (s) => -Math.sin(s.th) * (basis.cx - s.x) - Math.cos(s.th) * (basis.cz - s.z) > 0;

  // One row of seats with whoever sits in them. getRec(seat) -> record or null.
  function drawSeatRow(seats, getRec, colors) {
    const facing = [], backing = [];
    for (const s of seats) (seesSeat(s) ? facing : backing).push(s);
    const sitters = (list, view) => {
      for (const s of list) {
        const rec = getRec(s);
        if (!rec || walkers.has(rec.p.id)) continue;
        const base = proj(s.x, s.y + 0.42, s.z);
        if (!base || base.d < 2.5) continue;
        let grow = 1;
        if (rec.born && !reduce) {
          const k = (nowT - rec.born) / 450;
          if (k < 1) {
            grow = 1 - Math.pow(1 - Math.max(0, k), 3);
            animating = true;
          } else rec.born = 0;
        }
        const dim = focusGroup && rec.group !== focusGroup && rec.p.id !== meId;
        drawFigure(rec, base, "bust", view, { dim, grow });
      }
    };
    const backs = (q, front) => {
      ctx.fillStyle = front ? colors.front : colors.seat;
      ctx.fill(q.back);
      ctx.strokeStyle = colors.top;
      ctx.lineWidth = 1;
      ctx.stroke(q.tops);
    };
    const qb = seatQuads(backing);
    ctx.fillStyle = colors.cushion;
    ctx.fill(qb.cush);
    sitters(backing, "back");
    backs(qb, false);
    if (facing.length) {
      const qf = seatQuads(facing);
      backs(qf, true);
      ctx.fillStyle = colors.cushion;
      ctx.fill(qf.cush);
      sitters(facing, "front");
    }
  }

  const TEAM_COLORS = { seat: "#e8938c", front: "#c9706a", cushion: "#a8524c", top: "rgba(251,250,244,0.6)" };
  // A lokum-pink carpet under the CC Delight row and their name on the
  // floor in front of it, readable from the seats.
  function drawTeamFloor() {
    if (!team.length) return;
    const span = ((team.length + 1) * TEAM_PITCH) / 2 / TEAM_R;
    const o = arcPts(TEAM_R + 0.5, 0.004, -span, span, 20), i = arcPts(6.45, 0.004, span, -span, 20);
    if (o && i) {
      fillPoly(o.concat(i), isDarkNow ? "rgba(232,147,140,0.16)" : "rgba(232,147,140,0.35)");
      ctx.beginPath();
      poly(o);
      ctx.strokeStyle = "rgba(232,147,140,0.55)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    const w = Math.min(2.6, TEAM_R * span * 0.8), zTop = 6.55, zBot = 7.15;
    const p00 = proj(-w, 0.006, zTop), p10 = proj(w, 0.006, zTop), p01 = proj(-w, 0.006, zBot);
    if (!p00 || !p10 || !p01 || basis.cz < zBot || Math.hypot(p10.x - p00.x, p10.y - p00.y) < 36) return;
    const VW = 1000, VH = 230;
    ctx.save();
    ctx.setTransform(((p10.x - p00.x) / VW) * dpr, ((p10.y - p00.y) / VW) * dpr, ((p01.x - p00.x) / VH) * dpr, ((p01.y - p00.y) / VH) * dpr, p00.x * dpr, p00.y * dpr);
    ctx.fillStyle = isDarkNow ? "rgba(247,229,208,0.9)" : "#720000";
    ctx.font = "800 170px Montserrat, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(labels.team || "CC DELIGHT", VW / 2, VH / 2 + 8, VW);
    ctx.restore();
  }

  // The floor between the stage and row 1: the CC Delight row and anyone walking there.
  function drawPit(walking) {
    const items = walking.map((id) => {
      const w = walkers.get(id);
      return { d: depth(w.x, w.y, w.z), draw: () => drawWalker(id) };
    });
    drawTeamFloor();
    items.push({ d: depth(0, 0, TEAM_R), draw: () => drawSeatRow(team.map((t) => t.seat), (s) => team[s.i], TEAM_COLORS) });
    items.sort((a, b) => b.d - a.d);
    for (const it of items) it.draw();
  }

  let animating = false;
  function frame(now) {
    raf = 0;
    if (!W) return;
    animating = false;
    nowT = now;
    const dt = Math.min(0.06, lastT ? (now - lastT) / 1000 : 0);
    lastT = now;
    if (anim) {
      const k = Math.min(1, (now - anim.t0) / anim.dur);
      const e = anim.ease === "linear" ? k : anim.ease === "inout" ? (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2) : 1 - Math.pow(1 - k, 3);
      for (const key in anim.to) cam[key] = anim.from[key] + (anim.to[key] - anim.from[key]) * e;
      if (k >= 1) {
        anim = null;
        cam.yaw = ((cam.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
      } else animating = true;
    }
    // walking
    for (const [id, w] of walkers) {
      if (w.moving) {
        const dx = w.tx - w.x, dz = w.tz - w.z;
        const dist = Math.hypot(dx, dz);
        const stepLen = WALK_SPEED * dt;
        if (dist <= stepLen || dist < 0.02) {
          w.x = w.tx;
          w.z = w.tz;
          w.moving = false;
        } else {
          w.x += (dx / dist) * stepLen;
          w.z += (dz / dist) * stepLen;
          // never through the stage
          const R = Math.hypot(w.x, w.z);
          if (R < PIT_IN) {
            w.x *= PIT_IN / R;
            w.z *= PIT_IN / R;
          }
          w.phase += stepLen * 2.6;
        }
        animating = true;
      }
      const gy = heightAt(Math.hypot(w.x, w.z));
      if (Math.abs(gy - w.y) > 0.005) {
        w.y += (gy - w.y) * Math.min(1, dt * 12 || 1);
        animating = true;
      } else w.y = gy;
      void id;
    }

    setBasis();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawRoom();
    drawStage();

    newHits = [];
    labelsToDraw = [];
    heads = new Map();
    // who is walking on which level
    const onLevel = new Map();
    for (const [id, w] of walkers) {
      if (!recOf(id)) continue;
      const l = levelAt(Math.hypot(w.x, w.z));
      if (!onLevel.has(l)) onLevel.set(l, []);
      onLevel.get(l).push(id);
    }
    const layers = LAYOUT.rows.map((row) => ({ row, d: depth(0, row.y, row.R) }));
    layers.push({ pit: true, d: depth(0, 0, TEAM_R) });
    layers.sort((a, b) => b.d - a.d);
    for (const layer of layers) {
      if (layer.pit) {
        drawPit(onLevel.get(-1) || []);
        continue;
      }
      const row = layer.row;
      const prev = row.r ? LAYOUT.rows[row.r - 1] : null;
      const Ri = row.R - 0.55, Ro = row.R + 0.4;
      if (row.r) {
        const top = arcPts(Ri, row.y, -row.span, row.span);
        const bot = arcPts(Ri, prev.y, row.span, -row.span);
        if (top && bot) fillPoly(top.concat(bot), theme.riser);
      }
      const o = arcPts(Ro, row.y, -row.span, row.span);
      const i = arcPts(Ri, row.y, row.span, -row.span);
      if (o && i) {
        fillPoly(o.concat(i), theme.tread(row.r));
        ctx.beginPath();
        ctx.moveTo(i[0].x, i[0].y);
        for (const p of i) ctx.lineTo(p.x, p.y);
        ctx.strokeStyle = theme.edge;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.fillStyle = theme.aisleLight;
      for (const a of row.aisles) {
        const p = proj(Ri * Math.sin(a), row.y + 0.02, Ri * Math.cos(a));
        if (!p) continue;
        const rr = Math.max(0.8, p.s * 0.07);
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, TAU);
        ctx.fill();
      }
      drawSeatRow(row.seats, (s) => (occupant[s.i] ? people.get(occupant[s.i]) : null), { seat: theme.seat, front: theme.seatFront, cushion: theme.cushion, top: theme.seatTop });
      const here = (onLevel.get(row.r) || []).map((id) => ({ id, d: depth(walkers.get(id).x, row.y, walkers.get(id).z) })).sort((a, b) => b.d - a.d);
      for (const { id } of here) drawWalker(id);
      drawRowEnds(row);
    }
    drawBeams();

    // name tags, then chat bubbles on top
    ctx.font = "600 11px Montserrat, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    labelsToDraw.sort((a, b) => Number(b.strong) - Number(a.strong) || Number(!!b.team) - Number(!!a.team) || b.y - a.y);
    const placed = [];
    for (const l of labelsToDraw) {
      l.w = Math.min(90, ctx.measureText(l.text).width) + 12;
      if (!l.strong && placed.some((o) => Math.abs(o.x - l.x) < (o.w + l.w) / 2 + 2 && Math.abs(o.y - l.y) < 19)) continue;
      placed.push(l);
      if (placed.length >= 40) break;
    }
    for (const l of placed.reverse()) {
      ctx.fillStyle = l.strong ? "#b01c1c" : l.team ? "#e8938c" : theme.labelBg;
      roundRect(l.x - l.w / 2, l.y - 17, l.w, 17, 8.5);
      ctx.fill();
      ctx.fillStyle = l.team && !l.strong ? "#2a0000" : theme.label;
      ctx.fillText(l.text, l.x, l.y - 8.5, 84);
    }
    drawBubbles(now);
    hits = newHits;
    if (animating) request();
    if (screen.kind === "video" && video && !video.paused && !videoTimer && document.visibilityState === "visible") {
      // a playing video redraws the hall about 15 times a second
      videoTimer = setTimeout(() => {
        videoTimer = 0;
        request();
      }, 66);
    }
  }

  function drawBubbles(now) {
    let next = Infinity;
    const list = [];
    for (const [id, b] of bubbles) {
      if (b.until <= now) {
        bubbles.delete(id);
        continue;
      }
      next = Math.min(next, b.until);
      const hd = heads.get(id);
      if (hd) list.push({ id, b, hd });
    }
    list.sort((a, b) => a.b.at - b.b.at);
    ctx.font = "500 12px Montserrat, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const placedB = [];
    // newest last on screen, so place the newest first (lowest, by its head)
    for (const { id, b, hd } of list.slice(-14).reverse()) {
      const lines = wrap(b.text, 150, 2);
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 16;
      const hgt = lines.length * 15 + 10;
      const x = Math.max(4, Math.min(W - w - 4, hd.x - w / 2));
      let y = hd.y - 24 - hgt;
      // stack bubbles that would cover each other
      for (let k = 0; k < 6; k++) {
        const hit = placedB.find((o) => x < o.x + o.w + 4 && o.x < x + w + 4 && y < o.y + o.h + 4 && o.y < y + hgt + 4);
        if (!hit) break;
        y = hit.y - hgt - 6;
      }
      y = Math.max(4, y);
      placedB.push({ x, y, w, h: hgt });
      const mine = id === meId;
      if (y + hgt + 7 < hd.y - 20) {
        ctx.strokeStyle = mine ? "#720000" : "rgba(251,250,244,0.8)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(Math.max(x + 10, Math.min(x + w - 10, hd.x)), y + hgt);
        ctx.lineTo(hd.x, hd.y - 6);
        ctx.stroke();
      }
      ctx.fillStyle = mine ? "#720000" : "rgba(251,250,244,0.96)";
      roundRect(x, y, w, hgt, 9);
      ctx.fill();
      ctx.beginPath();
      const tx = Math.max(x + 10, Math.min(x + w - 10, hd.x));
      ctx.moveTo(tx - 6, y + hgt - 0.5);
      ctx.lineTo(tx, y + hgt + 7);
      ctx.lineTo(tx + 6, y + hgt - 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = mine ? "#fbfaf4" : "#1c1c1e";
      lines.forEach((l, i) => ctx.fillText(l, x + 8, y + 5 + i * 15));
    }
    if (next < Infinity) setTimeout(request, Math.max(16, next - now + 10));
  }
  function wrap(text, max, maxLines) {
    const words = String(text).split(/\s+/);
    const lines = [];
    let cur = "";
    for (const w of words) {
      const t = cur ? cur + " " + w : w;
      if (ctx.measureText(t).width <= max || !cur) cur = t;
      else {
        lines.push(cur);
        cur = w;
      }
      if (lines.length === maxLines) break;
    }
    if (lines.length < maxLines && cur) lines.push(cur);
    const out = lines.slice(0, maxLines).map((l) => (ctx.measureText(l).width > max ? truncate(l, max) : l));
    if (words.join(" ").length > out.join(" ").length) out[out.length - 1] = truncate(out[out.length - 1] + "…", max);
    return out;
  }
  function truncate(s, max) {
    let t = s;
    while (t.length > 1 && ctx.measureText(t).width > max) t = t.slice(0, -2) + "…";
    return t;
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function request() {
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function animateTo(to, dur = 700, ease = "out") {
    if (reduce) {
      Object.assign(cam, to);
      request();
      return;
    }
    const from = {};
    for (const k in to) from[k] = cam[k];
    anim = { from, to, t0: performance.now(), dur, ease };
    request();
  }
  // nearest equivalent of a yaw, so "reset" never spins the long way round
  const nearYaw = (y) => y + TAU * Math.round((cam.yaw - y) / TAU);

  // ---- seats ----
  function seatFor(group) {
    let sx = 0, sz = 0, sy = 0, n = 0;
    for (const rec of people.values()) {
      if (rec.group !== group || rec.seat < 0) continue;
      const s = LAYOUT.seats[rec.seat];
      sx += s.x; sz += s.z; sy += s.row; n++;
    }
    if (!n) {
      for (const s of LAYOUT.priority) if (!occupant[s.i]) return s.i;
      return -1;
    }
    sx /= n; sz /= n; sy /= n;
    let best = -1, bd = Infinity;
    for (const s of LAYOUT.seats) {
      if (occupant[s.i]) continue;
      const d = (s.x - sx) ** 2 + (s.z - sz) ** 2 + (s.row - sy) ** 2 * 0.5;
      if (d < bd) { bd = d; best = s.i; }
    }
    return best;
  }

  function setPeople(list, { animateIn = true } = {}) {
    const ids = new Set(list.map((p) => p.id));
    for (const [id, rec] of people) {
      if (ids.has(id)) continue;
      if (rec.seat >= 0) occupant[rec.seat] = null;
      people.delete(id);
      if (id !== meId) walkers.delete(id);
    }
    const fresh = [];
    for (const p of list) {
      const rec = people.get(p.id);
      if (rec) {
        rec.p = p;
        rec.look = lookFor(p);
      } else fresh.push(p);
    }
    const size = new Map();
    for (const p of list) size.set(groupOf(p), (size.get(groupOf(p)) || 0) + 1);
    fresh.sort((a, b) => size.get(groupOf(b)) - size.get(groupOf(a)) || groupOf(a).localeCompare(groupOf(b)) || a.name.localeCompare(b.name));
    const born = animateIn && people.size ? performance.now() : animateIn ? performance.now() + 300 : 0;
    fresh.forEach((p, k) => {
      const group = groupOf(p);
      const rec = { p, group, look: lookFor(p), seat: -1, born: born ? born + Math.min(900, k * 2) : 0 };
      people.set(p.id, rec);
      rec.seat = seatFor(group);
      if (rec.seat >= 0) occupant[rec.seat] = p.id;
    });
    request();
  }

  function setTeam(list) {
    const seats = teamSeats(list.length);
    team = list.map((m, i) => ({ p: { ...m, id: m.uid || m.id }, look: lookFor(m, TEAM_LOOK), team: true, group: "cc", seat: seats[i] }));
    teamByUid.clear();
    for (const t of team) if (t.p.uid) teamByUid.set(t.p.uid, t);
    request();
  }

  // Where someone's "home" is: their seat (or team seat), for standing up.
  function homeOf(id) {
    const rec = people.get(id);
    if (rec && rec.seat >= 0) return LAYOUT.seats[rec.seat];
    const t = teamByUid.get(id);
    return t ? t.seat : null;
  }
  const seatOf = (id) => {
    const rec = people.get(id);
    if (rec && rec.seat >= 0) {
      const s = LAYOUT.seats[rec.seat];
      return { row: s.row + 1, num: s.num };
    }
    if (teamByUid.has(id)) return { team: true };
    return null;
  };

  // Others walking: positions from the server, walked to smoothly.
  function setMoves(moves, { jump = false } = {}) {
    for (const m of moves) {
      if (m.id === meId && !jump) continue;
      if (m.sit) {
        walkers.delete(m.id);
        continue;
      }
      const [x, z] = clampWalk(m.x, m.z);
      let w = walkers.get(m.id);
      if (!w) {
        const home = homeOf(m.id);
        const start = jump || !home ? [x, z] : clampWalk(home.x * 0.98, home.z * 0.98);
        w = { x: start[0], z: start[1], y: heightAt(Math.hypot(start[0], start[1])), tx: x, tz: z, moving: true, phase: 0 };
        walkers.set(m.id, w);
      }
      w.tx = x;
      w.tz = z;
      w.moving = true;
    }
    request();
    if (moves.some((m) => m.id === meId)) onWalkChange?.(walkers.has(meId));
  }

  // You: stand up and walk to a point; sit down again.
  function walkTo(x, z) {
    const [tx, tz] = clampWalk(x, z);
    let w = walkers.get(meId);
    if (!w) {
      const home = homeOf(meId);
      const [sx, sz] = home ? clampWalk(home.x * 0.98, home.z * 0.98) : [tx, tz];
      w = { x: sx, z: sz, y: heightAt(Math.hypot(sx, sz)), tx, tz, moving: true, phase: 0 };
      walkers.set(meId, w);
      onWalkChange?.(true);
    }
    w.tx = tx;
    w.tz = tz;
    w.moving = true;
    onMove?.({ x: Math.round(tx * 100) / 100, z: Math.round(tz * 100) / 100 });
    request();
  }
  function sitDown() {
    if (!walkers.delete(meId)) return;
    onWalkChange?.(false);
    onMove?.({ sit: true });
    request();
  }

  function say(id, text, at) {
    bubbles.set(id, { text, at: at || Date.now(), until: performance.now() + Math.min(9000, 4000 + text.length * 60) });
    request();
  }

  function setScreen(sc) {
    if (!sc) return;
    const same = sc.kind === screen.kind && sc.v === screen.v;
    screen = { kind: sc.kind || "default", v: sc.v || 0, caption: sc.caption || "", url: sc.url || "" };
    if (same) return request();
    screenImg = null;
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
      video.remove();
      video = null;
    }
    if (screen.kind === "image" && screen.url) {
      screenImg = new Image();
      screenImg.decoding = "async";
      screenImg.onload = () => request();
      screenImg.src = screen.url;
    }
    if (screen.kind === "video" && screen.url) {
      video = document.createElement("video");
      video.className = "hall-video";
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.setAttribute("playsinline", "");
      video.preload = "auto";
      video.src = screen.url;
      video.addEventListener("loadeddata", () => request());
      video.addEventListener("playing", () => request());
      container.append(video);
      video.play().catch(() => {});
    }
    request();
  }

  // ---- input: drag to turn (all the way round), pinch or wheel to zoom,
  // tap a person to see who it is, tap the floor or a step to walk there ----
  const pointers = new Map();
  let dragged = false, startX = 0, startY = 0, pinch0 = 0, dist0 = 0;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const LIM = { pitchMin: 0.12, pitchMax: 1.35, distMin: 6, distMax: 80 };
  canvas.addEventListener("pointerdown", (e) => {
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    anim = null;
    touched = true;
    if (pointers.size === 1) {
      dragged = false;
      startX = e.clientX;
      startY = e.clientY;
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
      dist0 = cam.dist;
      dragged = true;
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, cur);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch0) cam.dist = clamp((dist0 * pinch0) / d, LIM.distMin, LIM.distMax);
      request();
      return;
    }
    if (Math.abs(cur.x - startX) + Math.abs(cur.y - startY) > 6) dragged = true;
    if (!dragged) return;
    cam.yaw -= (cur.x - prev.x) * 0.006;
    cam.pitch = clamp(cam.pitch + (cur.y - prev.y) * 0.005, LIM.pitchMin, LIM.pitchMax);
    request();
  });
  const up = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size) return;
    if (!dragged && e.type === "pointerup") tap(e);
    pinch0 = 0;
  };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      anim = null;
      touched = true;
      cam.dist = clamp(cam.dist * Math.exp(e.deltaY * 0.0012), LIM.distMin, LIM.distMax);
      request();
    },
    { passive: false }
  );
  function tap(e) {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null;
    for (const hh of hits) {
      const d = Math.hypot(hh.x - x, hh.y - y);
      if (d > hh.r + 6) continue;
      if (!best || hh.d < best.d) best = hh;
    }
    if (best) {
      selected = best.id;
      request();
      const rec = recOf(best.id) || team.find((t) => t.p.id === best.id);
      onPick?.(rec ? { ...rec.p, team: !!rec.team } : null);
      return;
    }
    const spot = pickFloor(x, y);
    if (spot) {
      selected = null;
      onPick?.(null);
      walkTo(spot.x, spot.z);
      return;
    }
    selected = null;
    request();
    onPick?.(null);
  }

  function focusOn(x, y, z, th) {
    animateTo({ tx: x, ty: y + 0.9, tz: z, dist: 9, ox: 0, oy: 0.08, yaw: nearYaw(th * 0.6), pitch: 1.0 }, 900);
  }
  function focusSeat(id) {
    const w = walkers.get(id);
    if (w) {
      selected = id;
      focusOn(w.x, w.y + 0.6, w.z, Math.atan2(w.x, w.z));
      return true;
    }
    const s = homeOf(id);
    if (!s) return false;
    selected = id;
    focusOn(s.x, s.y, s.z, s.th);
    return true;
  }

  // ---- lifecycle ----
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  const mq = matchMedia("(prefers-color-scheme: dark)");
  const themeChange = () => {
    isDarkNow = isDark();
    theme = THEMES[isDarkNow ? "dark" : "light"];
    request();
  };
  mq.addEventListener?.("change", themeChange);
  const mo = new MutationObserver(themeChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
  const vis = () => {
    if (!video) return;
    if (document.visibilityState === "visible") video.play().catch(() => {});
    else video.pause();
  };
  document.addEventListener("visibilitychange", vis);
  resize();
  if (!reduce && W) {
    const end = { yaw: DEF.yaw, dist: DEF.dist };
    cam.yaw = DEF.yaw - 0.6;
    cam.dist = DEF.dist * 1.25;
    animateTo(end, 1500);
  }

  return {
    setPeople,
    setTeam,
    setMoves,
    setScreen,
    say,
    walkTo,
    sitDown,
    isWalking: () => walkers.has(meId),
    seatOf,
    highlight(group) {
      focusGroup = group;
      request();
    },
    select(id) {
      selected = id;
      request();
    },
    focusMe: () => focusSeat(meId),
    focus: focusSeat,
    reset() {
      selected = null;
      animateTo({ ...DEF, yaw: nearYaw(DEF.yaw) });
    },
    zoom(k) {
      animateTo({ dist: clamp(cam.dist * k, LIM.distMin, LIM.distMax) }, 300);
    },
    // one slow turn all the way round the hall
    spin() {
      touched = true;
      animateTo({ yaw: cam.yaw + TAU }, 9000, "inout");
    },
    videoSound() {
      if (!video) return null;
      video.muted = !video.muted;
      if (!video.muted) video.play().catch(() => {});
      return !video.muted;
    },
    hasVideo: () => !!video,
    destroy() {
      cancelAnimationFrame(raf);
      clearTimeout(videoTimer);
      ro.disconnect();
      mo.disconnect();
      mq.removeEventListener?.("change", themeChange);
      document.removeEventListener("visibilitychange", vis);
      if (video) {
        video.pause();
        video.remove();
      }
      canvas.remove();
    },
  };
}
