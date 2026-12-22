"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { PenCircle } from "@/components/brand/Marks";
import { coffeeCopy, fortunes, type Fortune, type Lang } from "@/lib/coffee-fortunes";

// ============================================================
// Turkish coffee fortune on the home page.
// 1. Stir: drag in circles inside the cup (mouse, pen or finger).
//    The coffee swirls with the spoon, faster in the middle like a
//    real vortex. "Stir for me" does it for keyboard users.
// 2. When it is stirred enough the cup turns over onto the saucer,
//    rests for a moment, and turns back.
// 3. The grounds inside show a shape, and the reading appears.
// - Touch: only the cup itself captures the finger (touch-action:
//   none), the rest of the section scrolls as usual.
// - Reduced motion: no flipping, the cup simply fades to the grounds.
// - The canvas only animates while the section is on screen.
// ============================================================

const TURNS = 3; // full circles of stirring needed
const MAX_VEL = 14; // rad/s
const COFFEE_DARK = "rgba(52,29,14,";

type Phase = "stir" | "flip" | "rest" | "read";

const rand = (a: number, b: number) => a + Math.random() * (b - a);

function pickFortune(): Fortune {
  let last = "";
  try {
    last = sessionStorage.getItem("exp-fal-last") ?? "";
  } catch {}
  const pool = fortunes.filter((f) => f.id !== last);
  const f = pool[Math.floor(Math.random() * pool.length)];
  try {
    sessionStorage.setItem("exp-fal-last", f.id);
  } catch {}
  return f;
}

// Crema texture: light foam blobs scattered over a disc, drawn once and
// then rotated every frame in three rings at different speeds.
function makeFoam(size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const R = size / 2;
  for (let i = 0; i < 420; i++) {
    const r = Math.sqrt(Math.random()) * R;
    const a = Math.random() * Math.PI * 2 + r / R * 2.2; // a slight spiral
    const x = R + r * Math.cos(a);
    const y = R + r * Math.sin(a);
    const s = rand(1.5, 7) * (size / 400);
    const light = Math.random() < 0.75;
    g.fillStyle = light ? `rgba(214,168,118,${rand(0.18, 0.55).toFixed(2)})` : `rgba(28,14,6,${rand(0.2, 0.45).toFixed(2)})`;
    g.beginPath();
    g.ellipse(x, y, s * rand(1, 2.4), s, a + Math.PI / 2, 0, Math.PI * 2);
    g.fill();
  }
  // Long crema streaks that make the rotation easy to see.
  g.lineCap = "round";
  for (let i = 0; i < 14; i++) {
    const r = rand(0.15, 0.9) * R;
    const a0 = Math.random() * Math.PI * 2;
    g.strokeStyle = `rgba(222,180,132,${rand(0.25, 0.5).toFixed(2)})`;
    g.lineWidth = rand(2, 5) * (size / 400);
    g.beginPath();
    g.arc(R, R, r, a0, a0 + rand(0.5, 1.4));
    g.stroke();
  }
  return c;
}

// The inside of the cup after it has been turned over: white porcelain,
// grounds that slid towards the rim, and the shape of the fortune.
function drawGrounds(g: CanvasRenderingContext2D, R: number, fortune: Fortune) {
  const cx = R;
  const cy = R;
  g.clearRect(0, 0, R * 2, R * 2);
  g.save();
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.clip();

  const porcelain = g.createRadialGradient(cx - R * 0.15, cy - R * 0.2, R * 0.1, cx, cy, R);
  porcelain.addColorStop(0, "#fbfaf4");
  porcelain.addColorStop(0.7, "#f1ebe0");
  porcelain.addColorStop(1, "#d9cfc0");
  g.fillStyle = porcelain;
  g.fillRect(0, 0, R * 2, R * 2);

  // A faint coffee stain on the floor of the cup.
  const stain = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.75);
  stain.addColorStop(0, "rgba(120,80,48,0.18)");
  stain.addColorStop(1, "rgba(120,80,48,0)");
  g.fillStyle = stain;
  g.fillRect(0, 0, R * 2, R * 2);

  const dot = (x: number, y: number, r: number, a: number) => {
    g.fillStyle = COFFEE_DARK + a.toFixed(2) + ")";
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  const k = R / 150; // scale everything to the cup size

  // Drips: grounds that ran outwards towards the rim.
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2;
    const r0 = rand(0.35, 0.75) * R;
    const len = rand(0.12, 0.4) * R;
    const steps = Math.ceil(len / (1.4 * k));
    const wob = rand(-0.15, 0.15);
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const r = r0 + t * len;
      const aa = a + wob * t;
      dot(cx + r * Math.cos(aa) + rand(-1, 1) * k, cy + r * Math.sin(aa) + rand(-1, 1) * k, (2.4 - 1.6 * t) * k * rand(0.6, 1), rand(0.25, 0.55));
    }
  }
  // Clumps near the rim, where most grounds collect.
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = rand(0.72, 0.98) * R;
    const x0 = cx + r * Math.cos(a);
    const y0 = cy + r * Math.sin(a);
    const spread = rand(4, 14) * k;
    for (let j = 0; j < 40; j++) dot(x0 + rand(-1, 1) * spread, y0 + rand(-1, 1) * spread, rand(0.6, 2.2) * k, rand(0.3, 0.7));
  }
  // Loose specks everywhere.
  for (let i = 0; i < 420; i++) {
    const r = Math.sqrt(Math.random()) * R;
    const a = Math.random() * Math.PI * 2;
    dot(cx + r * Math.cos(a), cy + r * Math.sin(a), rand(0.4, 1.4) * k, rand(0.15, 0.5));
  }

  // The shape, made of dense grounds.
  const box = R * 1.0;
  const ox = cx - box / 2;
  const oy = cy - box / 2;
  const path = new Path2D(fortune.shape);
  g.save();
  g.translate(ox, oy);
  g.scale(box / 100, box / 100);
  g.clip(path, "evenodd");
  g.scale(100 / box, 100 / box);
  g.translate(-ox, -oy);
  for (let i = 0; i < 2600; i++) dot(ox + Math.random() * box, oy + Math.random() * box, rand(0.6, 2.4) * k, rand(0.5, 0.92));
  g.restore();
  // A soft halo of grounds around the shape so it does not look cut out.
  g.save();
  g.translate(ox, oy);
  g.scale(box / 100, box / 100);
  g.strokeStyle = COFFEE_DARK + "0.35)";
  g.lineWidth = 2.2;
  g.lineJoin = "round";
  g.stroke(path);
  g.restore();

  // Shadow where the wall meets the rim.
  const wall = g.createRadialGradient(cx, cy, R * 0.82, cx, cy, R);
  wall.addColorStop(0, "rgba(12,12,12,0)");
  wall.addColorStop(1, "rgba(12,12,12,0.22)");
  g.fillStyle = wall;
  g.fillRect(0, 0, R * 2, R * 2);
  g.restore();
}

export function CoffeeFortune() {
  const [lang, setLang] = useState<Lang>("en");
  const [phase, setPhase] = useState<Phase>("stir");
  const [progress, setProgress] = useState(0);
  const [fortune, setFortune] = useState<Fortune | null>(null);
  const [spoon, setSpoon] = useState<{ x: number; y: number; a: number } | null>(null);
  const [auto, setAuto] = useState(false);

  const wrapRef = useRef<HTMLDivElement>(null);
  const cupRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const foamRef = useRef<HTMLCanvasElement | null>(null);
  const sim = useRef({ angle: 0, vel: 0, progress: 0, lastA: 0, lastT: 0, dragging: false, visible: false, size: 0, dpr: 1 });
  const phaseRef = useRef<Phase>("stir");
  const fortuneRef = useRef<Fortune | null>(null);
  const timers = useRef<number[]>([]);
  const t = (k: keyof typeof coffeeCopy) => coffeeCopy[k][lang];

  // Remembered choice first, otherwise Turkish browsers get Turkish.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        const saved = localStorage.getItem("exp-fal-lang");
        if (saved === "en" || saved === "tr") setLang(saved);
        else if (navigator.language?.toLowerCase().startsWith("tr")) setLang("tr");
      } catch {}
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const chooseLang = (l: Lang) => {
    setLang(l);
    try {
      localStorage.setItem("exp-fal-lang", l);
    } catch {}
  };

  const setPhaseBoth = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };

  // ---------- drawing ----------
  const drawCoffee = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const g = cv.getContext("2d");
    if (!g) return;
    const { size, dpr, angle, vel } = sim.current;
    if (!size) return;
    const R = (size * dpr) / 2;
    if (!foamRef.current || foamRef.current.width !== Math.round(R * 2)) foamRef.current = makeFoam(Math.round(R * 2));
    const foam = foamRef.current;

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, R * 2, R * 2);
    g.save();
    g.beginPath();
    g.arc(R, R, R, 0, Math.PI * 2);
    g.clip();

    const base = g.createRadialGradient(R, R, 0, R, R, R);
    base.addColorStop(0, "#5c3a20");
    base.addColorStop(0.75, "#3a2211");
    base.addColorStop(1, "#24140a");
    g.fillStyle = base;
    g.fillRect(0, 0, R * 2, R * 2);

    // Three rings, the inner one turning fastest: a little vortex.
    const rings: [number, number, number][] = [
      [0, 0.42, 1.7],
      [0.42, 0.74, 1.25],
      [0.74, 1.01, 1],
    ];
    for (const [r0, r1, speed] of rings) {
      g.save();
      g.beginPath();
      g.arc(R, R, R * r1, 0, Math.PI * 2);
      if (r0 > 0) g.arc(R, R, R * r0, 0, Math.PI * 2, true);
      g.clip();
      g.translate(R, R);
      g.rotate(angle * speed);
      g.drawImage(foam, -R, -R);
      g.restore();
    }

    // The middle dips when you stir hard.
    const dip = Math.min(1, Math.abs(vel) / MAX_VEL);
    if (dip > 0.02) {
      const v = g.createRadialGradient(R, R, 0, R, R, R * 0.5);
      v.addColorStop(0, `rgba(16,8,3,${(0.75 * dip).toFixed(2)})`);
      v.addColorStop(1, "rgba(16,8,3,0)");
      g.fillStyle = v;
      g.fillRect(0, 0, R * 2, R * 2);
    }

    // Crema hugging the wall, and the wall's shadow.
    const edge = g.createRadialGradient(R, R, R * 0.8, R, R, R);
    edge.addColorStop(0, "rgba(200,150,98,0)");
    edge.addColorStop(0.85, "rgba(200,150,98,0.45)");
    edge.addColorStop(1, "rgba(30,16,8,0.9)");
    g.fillStyle = edge;
    g.fillRect(0, 0, R * 2, R * 2);

    // Light from the window.
    g.fillStyle = "rgba(255,248,236,0.10)";
    g.beginPath();
    g.ellipse(R * 0.62, R * 0.52, R * 0.34, R * 0.14, -0.6, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }, []);

  const drawReading = useCallback(() => {
    const cv = canvasRef.current;
    const f = fortuneRef.current;
    if (!cv || !f) return;
    const g = cv.getContext("2d");
    if (!g) return;
    const { size, dpr } = sim.current;
    g.setTransform(1, 0, 0, 1, 0, 0);
    drawGrounds(g, (size * dpr) / 2, f);
  }, []);

  // ---------- sizing ----------
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ro = new ResizeObserver(() => {
      const size = cv.clientWidth;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      sim.current.size = size;
      sim.current.dpr = dpr;
      cv.width = cv.height = Math.round(size * dpr);
      foamRef.current = null;
      if (phaseRef.current === "read" || phaseRef.current === "rest") drawReading();
      else drawCoffee();
    });
    ro.observe(cv);
    return () => ro.disconnect();
  }, [drawCoffee, drawReading]);

  // ---------- animation loop (only on screen, only while stirring) ----------
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    let raf = 0;
    let prev = performance.now();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const s = sim.current;
      if (phaseRef.current === "stir" || phaseRef.current === "flip") {
        if (!s.dragging) s.vel *= Math.exp(-dt * 1.4);
        s.angle += (s.vel + (reduced ? 0 : 0.06)) * dt;
        drawCoffee();
      }
      if (s.visible) raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      sim.current.visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (e.isIntersecting) {
        prev = performance.now();
        raf = requestAnimationFrame(tick);
      }
    });
    io.observe(wrap);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [drawCoffee]);

  useEffect(() => () => timers.current.forEach((id) => clearTimeout(id)), []);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  // ---------- flip and read ----------
  const finish = useCallback(() => {
    if (phaseRef.current !== "stir") return;
    const f = pickFortune();
    fortuneRef.current = f;
    setFortune(f);
    setSpoon(null);
    sim.current.dragging = false;
    try {
      navigator.vibrate?.(15);
    } catch {}
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPhaseBoth("flip");
    later(() => {
      setPhaseBoth("rest");
      drawReading();
    }, reduced ? 350 : 900);
    later(() => setPhaseBoth("read"), reduced ? 1100 : 2700);
  }, [drawReading]);

  const addStir = useCallback(
    (d: number) => {
      const s = sim.current;
      s.progress = Math.min(1, s.progress + Math.abs(d) / (TURNS * Math.PI * 2));
      setProgress(s.progress);
      if (s.progress >= 1) finish();
    },
    [finish],
  );

  // ---------- pointer stirring ----------
  const local = (e: ReactPointerEvent) => {
    const r = cupRef.current!.getBoundingClientRect();
    const x = e.clientX - r.left - r.width / 2;
    const y = e.clientY - r.top - r.height / 2;
    return { x, y, a: Math.atan2(y, x), d: Math.hypot(x, y) / (r.width / 2), w: r.width };
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== "stir" || auto) return;
    const p = local(e);
    if (p.d > 1.15) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const s = sim.current;
    s.dragging = true;
    s.lastA = p.a;
    s.lastT = performance.now();
    setSpoon({ x: p.x, y: p.y, a: p.a });
  };

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== "stir" || auto) return;
    const p = local(e);
    const s = sim.current;
    if (e.pointerType === "mouse" && !s.dragging) {
      setSpoon(p.d <= 1.05 ? { x: p.x, y: p.y, a: p.a } : null);
      return;
    }
    if (!s.dragging) return;
    const clampR = Math.min(p.d, 0.92) / (p.d || 1);
    setSpoon({ x: p.x * clampR, y: p.y * clampR, a: p.a });
    const now = performance.now();
    const dt = Math.max(0.008, (now - s.lastT) / 1000);
    let d = p.a - s.lastA;
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    s.lastA = p.a;
    s.lastT = now;
    if (p.d < 0.08) return; // too close to the middle to tell the direction
    const v = Math.max(-MAX_VEL, Math.min(MAX_VEL, d / dt));
    s.vel += (v - s.vel) * 0.35;
    addStir(d);
  };

  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    sim.current.dragging = false;
    if (e.pointerType !== "mouse") setSpoon(null);
  };

  // ---------- "stir for me" ----------
  const stirForMe = () => {
    if (phaseRef.current !== "stir" || auto) return;
    setAuto(true);
    const start = performance.now();
    let a = sim.current.angle;
    const step = () => {
      if (phaseRef.current !== "stir") {
        setAuto(false);
        return;
      }
      const el = (performance.now() - start) / 1000;
      const d = 0.16;
      a += d;
      sim.current.vel = 10;
      const w = cupRef.current?.clientWidth ?? 200;
      const r = w * 0.27;
      setSpoon({ x: Math.cos(a) * r, y: Math.sin(a) * r, a });
      addStir(d * Math.max(1, el));
      if (phaseRef.current === "stir") requestAnimationFrame(step);
      else setAuto(false);
    };
    requestAnimationFrame(step);
  };

  const again = () => {
    const s = sim.current;
    s.progress = 0;
    s.vel = 0;
    setProgress(0);
    setFortune(null);
    fortuneRef.current = null;
    setPhaseBoth("stir");
    drawCoffee();
  };

  const flipped = phase === "flip" || phase === "rest";
  const pct = Math.round(progress * 100);

  return (
    <section ref={wrapRef} id="kahve-fali" aria-labelledby="fal-title" className="scroll-mt-16 paper bg-[#F7E5D0] border-y-2 border-[#0C0C0C] overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 grid lg:grid-cols-2 gap-x-12 gap-y-8 items-center">
        {/* words */}
        <div className="reveal lg:col-start-1 lg:row-start-1 self-end">
          <div className="flex items-center justify-between gap-4">
            <h2 id="fal-title" className="text-[clamp(2.8rem,10vw,5.5rem)] leading-[0.9] tracking-[-0.02em] max-w-[10ch]">
              {t("title")}
            </h2>
            <div role="group" aria-label="Language" className="sticker shrink-0 p-1 gap-0 text-[14px] font-semibold">
              {(["en", "tr"] as Lang[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => chooseLang(l)}
                  aria-pressed={lang === l}
                  lang={l}
                  className={`min-w-11 h-9 rounded-full px-3 transition-colors ${lang === l ? "bg-[#0C0C0C] text-[#F7E5D0]" : "text-[#0C0C0C] hover:bg-[#0C0C0C]/10"}`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-5 text-lg sm:text-xl leading-relaxed text-[#0C0C0C]/75 max-w-md" lang={lang}>
            {t("intro")}
          </p>
        </div>

        {/* the cup on its saucer */}
        <div className="lg:col-start-2 lg:row-start-1 lg:row-span-2 flex justify-center">
          <div className={`cf-stage ${phase === "rest" ? "is-resting" : ""}`}>
            <svg viewBox="0 0 200 200" className="cf-saucer" aria-hidden="true">
              <circle cx="100" cy="100" r="97" fill="#FBFAF4" stroke="#0C0C0C" strokeWidth="2" />
              <circle cx="100" cy="100" r="88" fill="none" stroke="#720000" strokeWidth="5" />
              <circle cx="100" cy="100" r="88" fill="none" stroke="#FBFAF4" strokeWidth="1.4" strokeDasharray="1.5 5.4" />
              <circle cx="100" cy="100" r="80" fill="none" stroke="#720000" strokeWidth="0.8" />
              <circle cx="100" cy="100" r="66" fill="#efe7da" />
            </svg>

            {/* progress ring */}
            <svg viewBox="0 0 200 200" className="cf-ring" aria-hidden="true" style={{ opacity: phase === "stir" && progress > 0 ? 1 : 0 }}>
              <circle cx="100" cy="100" r="76" fill="none" stroke="#0C0C0C" strokeOpacity="0.12" strokeWidth="3" />
              <circle
                cx="100"
                cy="100"
                r="76"
                fill="none"
                stroke="#720000"
                strokeWidth="3.4"
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset={1 - progress}
                transform="rotate(-90 100 100)"
              />
            </svg>

            <div
              ref={cupRef}
              className={`cf-cup ${flipped ? "is-flipped" : ""} ${phase === "stir" && !auto ? "cursor-grab active:cursor-grabbing" : ""}`}
              role="img"
              aria-label={t("cupLabel")}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onPointerLeave={(e) => {
                if (e.pointerType === "mouse" && !sim.current.dragging) setSpoon(null);
              }}
            >
              <div className="cf-face cf-front">
                {/* handle */}
                <span className="cf-handle" aria-hidden="true" />
                <span className="cf-rim" aria-hidden="true" />
                <canvas ref={canvasRef} className="cf-liquid" />
                {phase === "stir" && progress === 0 && !spoon && (
                  <span className="cf-hint" aria-hidden="true">
                    <svg viewBox="0 0 100 100" className="cf-hint-arrow">
                      <path d="M50 8a42 42 0 1 1 -38 24" fill="none" stroke="#F7E5D0" strokeWidth="3" strokeLinecap="round" strokeDasharray="6 7" />
                      <path d="M4 25l8 8l7 -10" fill="none" stroke="#F7E5D0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span className="cf-hint-text" lang={lang}>{t("hint")}</span>
                  </span>
                )}
                {phase === "read" && <PenCircle className="cf-pen text-[#720000]" />}
                {spoon && phase === "stir" && (
                  <svg
                    className="cf-spoon"
                    viewBox="-14 -10 150 20"
                    aria-hidden="true"
                    style={{ transform: `translate(${spoon.x}px, ${spoon.y}px) rotate(${spoon.a}rad)` }}
                  >
                    <ellipse cx="0" cy="0" rx="12" ry="8" fill="#D8D2C8" stroke="#0C0C0C" strokeWidth="1.6" />
                    <path d="M11 -1.6 L132 -3 Q136 0 132 3 L11 1.6 Z" fill="#D8D2C8" stroke="#0C0C0C" strokeWidth="1.6" strokeLinejoin="round" />
                  </svg>
                )}
              </div>
              <div className="cf-face cf-back" aria-hidden="true">
                <span className="cf-handle" />
                <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full">
                  <circle cx="100" cy="100" r="98" fill="#FBFAF4" stroke="#0C0C0C" strokeWidth="2.5" />
                  <circle cx="100" cy="100" r="58" fill="#F1EBE0" stroke="#0C0C0C" strokeOpacity="0.35" strokeWidth="2" />
                  <circle cx="100" cy="100" r="48" fill="none" stroke="#720000" strokeOpacity="0.5" strokeWidth="1" />
                  <text x="100" y="97" textAnchor="middle" fontSize="13" fontWeight="700" fill="#720000">EUROXPRO&apos;27</text>
                  <text x="100" y="114" textAnchor="middle" fontSize="9" fill="#720000" fillOpacity="0.75">{t("stamp")}</text>
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* controls and the reading */}
        <div className="lg:col-start-1 lg:row-start-2 self-start min-h-[220px]" aria-live="polite" lang={lang}>
          {phase === "stir" && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <button
                type="button"
                onClick={stirForMe}
                disabled={auto}
                className="inline-flex items-center rounded-full bg-[#720000] text-[#FBFAF4] font-semibold text-[17px] px-7 h-[54px] hover:bg-[#8e1212] disabled:opacity-60 transition-colors"
              >
                {t("stirForMe")}
              </button>
              <p className="text-[15px] font-semibold text-[#0C0C0C]/70 tabular-nums">
                {pct}% {t("stirred")}
              </p>
            </div>
          )}
          {(phase === "flip" || phase === "rest") && (
            <p className="font-serif-title text-2xl sm:text-3xl text-[#0C0C0C]/80">{phase === "flip" ? t("flipping") : t("cooling")}</p>
          )}
          {phase === "read" && fortune && (
            <div className="cf-card">
              <p className="text-[15px] font-semibold text-[#720000]">{t("inYourCup")}</p>
              <p className="mt-1 font-serif-title text-3xl sm:text-4xl leading-tight">{fortune.name[lang]}</p>
              <p className="mt-3 text-[17px] sm:text-lg leading-relaxed text-[#0C0C0C]/80">{fortune.text[lang]}</p>
              <button
                type="button"
                onClick={again}
                className="mt-6 inline-flex items-center rounded-full bg-[#0C0C0C] text-[#F7E5D0] font-semibold text-[16px] px-6 h-12 hover:bg-[#720000] transition-colors"
              >
                {t("again")}
              </button>
            </div>
          )}
          <p className="mt-6 text-[13px] text-[#0C0C0C]/55">{t("note")}</p>
        </div>
      </div>
    </section>
  );
}
