"use client";

import { useEffect, useRef, type ReactNode } from "react";

// ============================================================
// Makes the home tile medallion something you can hold and spin.
// - Press and hold: the slow ring turning eases to a stop.
// - Drag (any direction, like turning a wheel): the rings follow
//   your hand; a quick flick keeps them spinning.
// - Let go: the spin glides down and the slow turning comes back.
// Touch: a quick swipe still scrolls the page. The rings only take
// the finger after a short still press, so scrolling is never blocked.
// Reduced motion: no idle turning and no glide, but a drag still
// turns the rings by hand.
// ============================================================

const HOLD_MS = 180; // touch: still press before a drag can spin
const FRICTION = 0.968; // velocity kept per 16 ms after release
const MAX_V = 2.4; // deg per ms cap for a flick

export function SpinMedallion({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const grab = root?.querySelector<HTMLElement>(".th-grab");
    if (!root || !grab) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const rings = () =>
      Array.from(root.querySelectorAll<SVGElement>(".th-ring")).flatMap((el) => el.getAnimations?.() ?? []);

    let angle = 0; // extra rotation from the hand, deg
    let v = 0; // deg per ms
    let rate = 1; // playback rate of the idle CSS turning
    let targetRate = 1;
    let held = false;
    let dragging = false;
    let lastA = 0;
    let lastY = 0;
    let lastT = 0;
    let raf = 0;
    let prev = 0;
    let holdTimer = 0;
    let touchArmed = false;
    let startX = 0;
    let startY = 0;

    const apply = () => {
      grab.style.rotate = `${angle.toFixed(2)}deg`;
    };

    const setRate = (r: number) => {
      rate = r;
      for (const a of rings()) a.playbackRate = Math.max(0, r);
    };

    const tick = (now: number) => {
      const dt = Math.min(48, now - (prev || now));
      prev = now;
      let busy = false;
      if (!dragging && Math.abs(v) > 0.0015 && !reduced.matches) {
        angle += v * dt;
        v *= Math.pow(FRICTION, dt / 16);
        apply();
        busy = true;
      } else if (!dragging) {
        v = 0;
      }
      if (dragging) busy = true;
      if (Math.abs(rate - targetRate) > 0.01) {
        // ease the idle turning: quicker to stop, gentler to come back
        const k = targetRate < rate ? 0.18 : 0.04;
        setRate(rate + (targetRate - rate) * Math.min(1, k * (dt / 16)));
        busy = true;
      } else if (rate !== targetRate) {
        setRate(targetRate);
      }
      if (busy) raf = requestAnimationFrame(tick);
      else {
        raf = 0;
        prev = 0;
      }
    };
    const run = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const centre = () => {
      const r = root.getBoundingClientRect();
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, R: r.width / 2 };
    };

    const hold = () => {
      held = true;
      v = 0;
      targetRate = 0;
      root.classList.add("is-held");
      run();
    };

    const startDrag = (x: number, y: number) => {
      const { cx, cy } = centre();
      dragging = true;
      lastA = Math.atan2(y - cy, x - cx);
      lastY = y;
      lastT = performance.now();
      v = 0;
      root.classList.add("is-dragging");
      run();
    };

    const drag = (x: number, y: number) => {
      if (!dragging) return;
      const { cx, cy } = centre();
      const now = performance.now();
      const a = Math.atan2(y - cy, x - cx);
      let d: number;
      if (Math.hypot(x - cx, y - cy) < 28) {
        // too close to the middle for a clean angle: up/down turns it
        d = (y - lastY) * 0.6;
      } else {
        d = ((a - lastA) * 180) / Math.PI;
        if (d > 180) d -= 360;
        if (d < -180) d += 360;
      }
      lastA = a;
      lastY = y;
      angle += d;
      apply();
      const dt = Math.max(1, now - lastT);
      lastT = now;
      const inst = Math.max(-MAX_V, Math.min(MAX_V, d / dt));
      v = v * 0.6 + inst * 0.4;
    };

    const release = () => {
      if (dragging && performance.now() - lastT > 90) v = 0; // stopped before letting go
      else v = Math.max(-MAX_V, Math.min(MAX_V, v * 1.35)); // a flick carries a little extra
      dragging = false;
      held = false;
      touchArmed = false;
      window.clearTimeout(holdTimer);
      targetRate = 1;
      root.classList.remove("is-held", "is-dragging");
      run();
    };

    const inside = (x: number, y: number) => {
      const { cx, cy, R } = centre();
      return Math.hypot(x - cx, y - cy) <= R;
    };

    // Mouse and pen: press holds, moving spins.
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === "touch" || e.button !== 0 || !inside(e.clientX, e.clientY)) return;
      e.preventDefault();
      hold();
      startDrag(e.clientX, e.clientY);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "touch") drag(e.clientX, e.clientY);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType !== "touch" && held) release();
    };

    // Touch: the press slows it at once; a still press arms the spin,
    // moving early is a scroll and is left to the page.
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return release();
      const t = e.touches[0];
      if (!inside(t.clientX, t.clientY)) return;
      startX = t.clientX;
      startY = t.clientY;
      touchArmed = true;
      hold();
      window.clearTimeout(holdTimer);
      holdTimer = window.setTimeout(() => {
        if (!touchArmed) return;
        touchArmed = false;
        startDrag(startX, startY);
        try {
          navigator.vibrate?.(8);
        } catch {}
      }, HOLD_MS);
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      if (touchArmed) {
        if (Math.hypot(t.clientX - startX, t.clientY - startY) > 8) release();
        return;
      }
      if (!dragging) return;
      if (e.cancelable) e.preventDefault();
      drag(t.clientX, t.clientY);
    };
    const onTouchEnd = () => {
      if (held || dragging) release();
    };
    const stopMenu = (e: Event) => {
      if (held) e.preventDefault();
    };

    root.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    root.addEventListener("touchstart", onTouchStart, { passive: true });
    root.addEventListener("touchmove", onTouchMove, { passive: false });
    root.addEventListener("touchend", onTouchEnd);
    root.addEventListener("touchcancel", onTouchEnd);
    root.addEventListener("contextmenu", stopMenu);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(holdTimer);
      root.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      root.removeEventListener("touchstart", onTouchStart);
      root.removeEventListener("touchmove", onTouchMove);
      root.removeEventListener("touchend", onTouchEnd);
      root.removeEventListener("touchcancel", onTouchEnd);
      root.removeEventListener("contextmenu", stopMenu);
    };
  }, []);

  return (
    <div ref={rootRef} className="th-medallion">
      {children}
    </div>
  );
}
