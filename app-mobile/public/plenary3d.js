// EUROXPRO'27 app — the plenary hall as a small 3D scene.
// 600 seats in a raked, fan-shaped auditorium facing a stage and screen.
// Everyone who has the app open takes a seat, people from the same country
// sit together, and seats stay put between refreshes. Drawn on one canvas
// with a hand-rolled perspective projection (no 3D library), and only when
// something changes, so a full hall costs nothing while it sits still.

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

// ---- colours ----------------------------------------------------------------
const TONES = ["#b01c1c", "#f7e5d0", "#e8938c", "#8e1212", "#aeaeb2"];
function toneIndex(p) {
  let hash = 0;
  for (const ch of p.id || p.name || "") hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return hash % TONES.length;
}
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

// A seated person seen from behind and a little above: shoulders and head,
// lit from the stage. One sprite per tone, scaled down when drawn.
function personSprite(color, ring) {
  const W = 40, H = 52;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d");
  const body = x.createLinearGradient(0, 24, 0, H);
  body.addColorStop(0, color);
  body.addColorStop(1, shade(color, -0.35));
  x.fillStyle = body;
  x.beginPath();
  x.moveTo(3, H);
  x.bezierCurveTo(2, 33, 8, 27, 20, 27);
  x.bezierCurveTo(32, 27, 38, 33, 37, H);
  x.closePath();
  x.fill();
  x.strokeStyle = "rgba(12,12,12,0.35)";
  x.lineWidth = 1.2;
  x.stroke();
  const head = x.createRadialGradient(16, 10, 2, 20, 15, 12);
  head.addColorStop(0, shade(color, 0.25));
  head.addColorStop(1, shade(color, -0.2));
  x.fillStyle = head;
  x.beginPath();
  x.arc(20, 15, 10.5, 0, Math.PI * 2);
  x.fill();
  x.stroke();
  if (ring) {
    x.strokeStyle = ring;
    x.lineWidth = 3;
    x.beginPath();
    x.arc(20, 15, 12, 0, Math.PI * 2);
    x.stroke();
  }
  return c;
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// ---- the scene ----------------------------------------------------------------
export function createHall3D({ container, meId, groupOf, labels, onPick, onSeats }) {
  const canvas = document.createElement("canvas");
  canvas.className = "hall3d-canvas";
  canvas.setAttribute("aria-hidden", "true");
  container.prepend(canvas);
  const ctx = canvas.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const sprites = TONES.map((c) => personSprite(c));
  const meSprite = personSprite("#b01c1c", "#fbfaf4");
  const logo = new Image();
  let theme = THEMES[isDark() ? "dark" : "light"];
  logo.onload = () => request();
  logo.src = "/brand/logo-on-dark.webp";
  const photos = new Map(); // url -> Image (loaded only when zoomed in)

  // seat index -> person, person id -> { p, seat, born }
  const occupant = new Array(SEATS).fill(null);
  const people = new Map();
  let focusGroup = null;
  let selected = null;

  // Camera orbits a point in the middle of the seating.
  const DEF = { yaw: 0.32, pitch: 0.52, dist: 46, tx: 0, ty: 1.6, tz: 12.5, ox: 0, oy: 0 };
  const cam = { ...DEF };
  let touched = false;
  let anim = null; // { from, to, t0, dur }
  let W = 0, H = 0, dpr = 1, focal = 1;
  let basis = null;
  let hits = []; // [{ id, x, y, r, z }] from the last frame
  let raf = 0;

  // Stand just far enough back that the whole room fits the box, whatever
  // its shape: project the outermost points and scale the distance.
  const OUTLINE = (() => {
    const last = LAYOUT.rows[ROWS - 1], first = LAYOUT.rows[0];
    const pts = [[-7.8, 8.4, -3.7], [7.8, 8.4, -3.7], [0, 0, 6]];
    for (const row of [first, last]) for (const a of [-row.span, 0, row.span]) pts.push([(row.R + 0.4) * Math.sin(a), row.y + 1.4, (row.R + 0.4) * Math.cos(a)]);
    return pts;
  })();
  function fitDist() {
    const portrait = W < H;
    // On a tall phone screen look from the side and from higher up, so the
    // wide fan runs down the screen instead of across it.
    DEF.pitch = portrait ? 0.92 : 0.56;
    DEF.yaw = portrait ? 0.98 : 0.3;
    DEF.tz = portrait ? 10 : 11.5;
    const keep = { ...cam };
    Object.assign(cam, { yaw: DEF.yaw, pitch: DEF.pitch, tx: DEF.tx, ty: DEF.ty, tz: DEF.tz, dist: 40, ox: 0, oy: 0 });
    // Fit the bounding box (not the camera target) to the box, centred,
    // leaving room for the buttons at the top.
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
    // right = f × up(0,1,0)
    let rx = -fz, rz = fx;
    const rl = Math.hypot(rx, rz);
    rx /= rl; rz /= rl;
    // up = right × f
    const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
    basis = { cx, cy, cz, fx, fy, fz, rx, rz, ux, uy, uz };
  }
  // world -> screen; returns null behind the camera
  function proj(x, y, z) {
    const b = basis;
    const vx = x - b.cx, vy = y - b.cy, vz = z - b.cz;
    const d = vx * b.fx + vy * b.fy + vz * b.fz;
    if (d < 0.5) return null;
    const s = focal / d;
    return { x: W / 2 + cam.ox * W + (vx * b.rx + vz * b.rz) * s, y: H * 0.5 + cam.oy * H - (vx * b.ux + vy * b.uy + vz * b.uz) * s, d, s };
  }
  const depth = (x, y, z) => (x - basis.cx) * basis.fx + (y - basis.cy) * basis.fy + (z - basis.cz) * basis.fz;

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
    // back wall behind the stage, then a floor wide enough that its edges stay out of sight
    const wg = proj(0, 0, -4.2), wt = proj(0, 22, -4.2);
    if (wg && wt) {
      const g2 = ctx.createLinearGradient(0, wt.y, 0, wg.y);
      g2.addColorStop(0, theme.sky[0]);
      g2.addColorStop(1, theme.wall);
      fillPoly([proj(-60, 22, -4.2), proj(60, 22, -4.2), proj(60, 0, -4.2), proj(-60, 0, -4.2)], g2);
    }
    fillPoly([proj(-60, 0, -4.2), proj(60, 0, -4.2), proj(60, 0, 80), proj(-60, 0, 80)], theme.floor);
    // carpet between the stage and the front row
    const a = 1.25;
    const outer = arcPts(R0 - 0.55, 0.002, -a, a);
    const inner = arcPts(6.2, 0.002, a, -a);
    if (outer && inner) fillPoly(outer.concat(inner), theme.pit);
  }

  function drawStage() {
    const a = 1.22, R = 6, top = 0.9, back = -3.4;
    const bx = R * Math.sin(a);
    const front = arcPts(R, top, -a, a, 30);
    const frontLow = arcPts(R, 0, a, -a, 30);
    if (!front || !frontLow) return;
    // screen behind the stage
    const sx = 7.6, sy0 = 2.3, sy1 = 8.3, sz = -3.7;
    const p00 = proj(-sx, sy1, sz), p10 = proj(sx, sy1, sz), p01 = proj(-sx, sy0, sz), p11 = proj(sx, sy0, sz);
    if (p00 && p10 && p01 && p11) {
      // frame and glow
      ctx.save();
      ctx.shadowColor = "rgba(176,28,28,0.55)";
      ctx.shadowBlur = 40 * (p10.s / 14);
      fillPoly([proj(-sx - 0.25, sy1 + 0.25, sz), proj(sx + 0.25, sy1 + 0.25, sz), proj(sx + 0.25, sy0 - 0.25, sz), proj(-sx - 0.25, sy0 - 0.25, sz)], "#0c0c0c");
      ctx.restore();
      ctx.save();
      const VW = 1600, VH = 630;
      ctx.setTransform(((p10.x - p00.x) / VW) * dpr, ((p10.y - p00.y) / VW) * dpr, ((p01.x - p00.x) / VH) * dpr, ((p01.y - p00.y) / VH) * dpr, p00.x * dpr, p00.y * dpr);
      const sg = ctx.createLinearGradient(0, 0, VW, VH);
      sg.addColorStop(0, "#5a0000");
      sg.addColorStop(0.55, "#720000");
      sg.addColorStop(1, "#2a0000");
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
      ctx.fillText(labels.screen, VW / 2, VH * 0.82);
      ctx.restore();
    }
    // stage block: front face, then the top
    fillPoly(front.concat(frontLow), theme.stageFront);
    const topPts = front.concat([proj(bx, top, back), proj(-bx, top, back)]);
    fillPoly(topPts, theme.stageTop);
    // lit front edge
    ctx.beginPath();
    poly(front);
    ctx.strokeStyle = theme.stageEdge;
    ctx.lineWidth = Math.max(1, front[15].s * 0.08);
    ctx.stroke();
    // lectern
    const lx = 2.6, lz = 1.4, lw = 0.45, lh = 1.15;
    const L = (x, y, z) => proj(lx + x, top + y, lz + z);
    fillPoly([L(-lw, 0, lw), L(lw, 0, lw), L(lw, lh, lw), L(-lw, lh, lw)], "#720000");
    fillPoly([L(-lw, lh, lw), L(lw, lh, lw), L(lw, lh, -lw), L(-lw, lh, -lw)], "#8e1212");
  }

  function drawBeams() {
    // Soft light from the truss onto the stage, drawn last.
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

  let isDarkNow = isDark();
  function frame(now) {
    raf = 0;
    if (!W) return;
    let more = false;
    if (anim) {
      const k = Math.min(1, (now - anim.t0) / anim.dur);
      const e = 1 - Math.pow(1 - k, 3);
      for (const key in anim.to) cam[key] = anim.from[key] + (anim.to[key] - anim.from[key]) * e;
      if (k >= 1) anim = null;
      else more = true;
    }
    setBasis();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawRoom();
    drawStage();

    // Rows far to near; within a row: cushions, people, then chair backs
    // (or the other way round where the camera sees the chair's front).
    const rowsByDepth = LAYOUT.rows.map((row) => ({ row, d: depth(0, row.y, row.R) })).sort((a, b) => b.d - a.d);
    const camX = basis.cx, camZ = basis.cz;
    const newHits = [];
    const labelsToDraw = [];
    const now2 = now;
    for (const { row } of rowsByDepth) {
      const prev = row.r ? LAYOUT.rows[row.r - 1] : null;
      const Ri = row.R - 0.55, Ro = row.R + 0.4;
      // riser (front face of the step) and tread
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
      // little step lights along the aisles
      ctx.fillStyle = theme.aisleLight;
      for (const a of row.aisles) {
        const p = proj(Ri * Math.sin(a), row.y + 0.02, Ri * Math.cos(a));
        if (!p) continue;
        const rr = Math.max(0.8, p.s * 0.07);
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
        ctx.fill();
      }

      const facing = [], backing = [];
      for (const s of row.seats) {
        // seat faces the stage (towards the origin)
        const sees = -Math.sin(s.th) * (camX - s.x) - Math.cos(s.th) * (camZ - s.z) > 0;
        (sees ? facing : backing).push(s);
      }
      const seatQuads = (list) => {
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
      };
      const drawBacks = (q, front) => {
        ctx.fillStyle = front ? theme.seatFront : theme.seat;
        ctx.fill(q.back);
        ctx.strokeStyle = theme.seatTop;
        ctx.lineWidth = 1;
        ctx.stroke(q.tops);
      };
      const drawPeople = (list) => {
        for (const s of list) {
          const occ = occupant[s.i];
          if (!occ) continue;
          const rec = people.get(occ);
          if (!rec) continue;
          const base = proj(s.x, s.y + 0.42, s.z);
          if (!base || base.d < 2.5) continue;
          let grow = 1;
          if (rec.born && !reduce) {
            const k = (now2 - rec.born) / 450;
            if (k < 1) {
              grow = 1 - Math.pow(1 - Math.max(0, k), 3);
              more = true;
            } else rec.born = 0;
          }
          const h = base.s * 1.0 * grow;
          const w = h * (40 / 52);
          if (base.x + w < 0 || base.x - w > W || base.y < -h || base.y - h > H) continue;
          const mine = rec.p.id === meId;
          const dim = focusGroup && rec.group !== focusGroup && !mine;
          ctx.globalAlpha = dim ? 0.22 : 1;
          ctx.drawImage(mine ? meSprite : sprites[rec.tone], base.x - w / 2, base.y - h, w, h);
          const hr = h * (10.5 / 52);
          const hx = base.x, hy = base.y - h + h * (15 / 52);
          // Their photo on the head once it is big enough to see.
          if (rec.p.photo && hr >= 6 && !dim) {
            let img = photos.get(rec.p.photo);
            if (!img) {
              img = new Image();
              img.decoding = "async";
              img.onload = () => request();
              img.src = rec.p.photo;
              photos.set(rec.p.photo, img);
            }
            if (img.complete && img.naturalWidth) {
              ctx.save();
              ctx.beginPath();
              ctx.arc(hx, hy, hr, 0, Math.PI * 2);
              ctx.clip();
              ctx.drawImage(img, hx - hr, hy - hr, hr * 2, hr * 2);
              ctx.restore();
            }
          }
          ctx.globalAlpha = 1;
          if (rec.p.id === selected) {
            ctx.beginPath();
            ctx.arc(hx, hy, hr + 3, 0, Math.PI * 2);
            ctx.strokeStyle = "#e8938c";
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
          if (!dim) newHits.push({ id: rec.p.id, x: hx, y: base.y - h * 0.45, r: Math.max(10, h * 0.55), d: base.d });
          if (mine || rec.p.id === selected || (hr >= 11 && !dim)) labelsToDraw.push({ x: hx, y: hy - hr - 4, text: mine ? labels.you : rec.p.name.split(" ")[0], strong: mine || rec.p.id === selected });
        }
      };
      const qb = seatQuads(backing);
      ctx.fillStyle = theme.cushion;
      ctx.fill(qb.cush);
      drawPeople(backing);
      drawBacks(qb, false);
      if (facing.length) {
        const qf = seatQuads(facing);
        drawBacks(qf, true);
        ctx.fillStyle = theme.cushion;
        ctx.fill(qf.cush);
        drawPeople(facing);
      }
    }
    drawBeams();

    // name tags on top, the nearest last; capped so they never become a wall
    // Strong ones (you, the picked person) first, then the nearest; skip any
    // tag that would overlap one already placed.
    ctx.font = "600 11px Montserrat, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    labelsToDraw.sort((a, b) => Number(b.strong) - Number(a.strong) || b.y - a.y);
    const placed = [];
    for (const l of labelsToDraw) {
      l.w = Math.min(90, ctx.measureText(l.text).width) + 12;
      if (!l.strong && placed.some((o) => Math.abs(o.x - l.x) < (o.w + l.w) / 2 + 2 && Math.abs(o.y - l.y) < 19)) continue;
      placed.push(l);
      if (placed.length >= 40) break;
    }
    for (const l of placed.reverse()) {
      const tw = l.w;
      ctx.fillStyle = l.strong ? "#b01c1c" : theme.labelBg;
      roundRect(l.x - tw / 2, l.y - 17, tw, 17, 8.5);
      ctx.fill();
      ctx.fillStyle = theme.label;
      ctx.fillText(l.text, l.x, l.y - 8.5, 84);
    }
    hits = newHits;
    if (more) request();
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
  function animateTo(to, dur = 700) {
    if (reduce) {
      Object.assign(cam, to);
      request();
      return;
    }
    const from = {};
    for (const k in to) from[k] = cam[k];
    anim = { from, to, t0: performance.now(), dur };
    request();
  }

  // ---- seats ----
  function seatFor(group) {
    // Sit next to compatriots: the free seat closest to where they are.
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
    }
    const fresh = [];
    for (const p of list) {
      const rec = people.get(p.id);
      if (rec) rec.p = p;
      else fresh.push(p);
    }
    // Bigger delegations first so they get the middle blocks.
    const size = new Map();
    for (const p of list) size.set(groupOf(p), (size.get(groupOf(p)) || 0) + 1);
    fresh.sort((a, b) => size.get(groupOf(b)) - size.get(groupOf(a)) || groupOf(a).localeCompare(groupOf(b)) || a.name.localeCompare(b.name));
    const born = animateIn && people.size ? performance.now() : animateIn ? performance.now() + 300 : 0;
    fresh.forEach((p, k) => {
      const group = groupOf(p);
      const rec = { p, group, tone: toneIndex(p), seat: -1, born: born ? born + Math.min(900, k * 2) : 0 };
      people.set(p.id, rec);
      rec.seat = seatFor(group);
      if (rec.seat >= 0) occupant[rec.seat] = p.id;
    });
    onSeats?.();
    request();
  }

  const seatOf = (id) => {
    const rec = people.get(id);
    if (!rec || rec.seat < 0) return null;
    const s = LAYOUT.seats[rec.seat];
    return { row: s.row + 1, num: s.num };
  };

  // ---- input: drag to turn, pinch or wheel to zoom, tap to pick ----
  const pointers = new Map();
  let dragged = false, startX = 0, startY = 0, pinch0 = 0, dist0 = 0;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const LIM = { yawMax: 1.15, pitchMin: 0.14, pitchMax: 1.2, distMin: 9, distMax: 70 };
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
    cam.yaw = clamp(cam.yaw - (cur.x - prev.x) * 0.006, -LIM.yawMax, LIM.yawMax);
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
    selected = best ? best.id : null;
    request();
    onPick?.(best ? people.get(best.id).p : null);
  }

  function focusSeat(id) {
    const rec = people.get(id);
    if (!rec || rec.seat < 0) return false;
    const s = LAYOUT.seats[rec.seat];
    selected = id;
    animateTo({ tx: s.x, ty: s.y + 0.9, tz: s.z, dist: 9, ox: 0, oy: 0.08, yaw: clamp(s.th * 0.6, -LIM.yawMax, LIM.yawMax), pitch: 1.0 }, 900);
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
  resize();
  // A short swing into place on arrival.
  if (!reduce && W) {
    const end = { yaw: DEF.yaw, dist: DEF.dist };
    cam.yaw = DEF.yaw - 0.6;
    cam.dist = DEF.dist * 1.25;
    animateTo(end, 1500);
  }

  return {
    setPeople,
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
      animateTo({ ...DEF });
    },
    zoom(k) {
      animateTo({ dist: clamp(cam.dist * k, LIM.distMin, LIM.distMax) }, 300);
    },
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
      mq.removeEventListener?.("change", themeChange);
      canvas.remove();
    },
  };
}
