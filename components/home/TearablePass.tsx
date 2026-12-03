"use client";

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { ArrowDown } from "lucide-react";

// ============================================================
// The delegate pass on the home page. Grab the stub (the countdown
// half) and pull it down: it tears along the perforation, falls away
// and then the pass puts itself back together.
// - Mouse/pen: drag anywhere on the stub.
// - Touch: drag the "Tear" tab straight away, or press and hold the
//   stub for a moment first, so a normal swipe still scrolls the page.
// - Keyboard: the "Tear" tab is a real button (Enter / Space).
// - Reduced motion: no swinging or falling, the stub just fades out
//   and back in.
// ============================================================

const THRESHOLD = 110; // px of downward pull that tears the stub off
const HOLD_MS = 220; // touch press-and-hold before a drag starts on the stub body

type Gsap = typeof import("gsap").gsap;

export function TearablePass({ main, stub }: { main: ReactNode; stub: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const stubRef = useRef<HTMLDivElement>(null);
  const gripRef = useRef<HTMLButtonElement>(null);
  const gsapRef = useRef<Gsap | null>(null);
  const busy = useRef(false);
  const suppressClick = useRef(false);

  const loadGsap = useCallback(async () => {
    if (!gsapRef.current) gsapRef.current = (await import("gsap")).gsap;
    return gsapRef.current;
  }, []);

  const isRow = () => window.matchMedia("(min-width: 640px)").matches;
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const tearOff = useCallback(async () => {
    const root = rootRef.current;
    const stubEl = stubRef.current;
    const mainEl = mainRef.current;
    if (!root || !stubEl || !mainEl || busy.current) return;
    busy.current = true;
    const gsap = await loadGsap();
    root.classList.add("is-torn");
    root.classList.remove("is-dragging");
    try {
      navigator.vibrate?.(12);
    } catch {}

    const done = () => {
      root.classList.remove("is-torn");
      gsap.set(stubEl, { clearProps: "transform,opacity" });
      busy.current = false;
    };

    if (reduced()) {
      gsap
        .timeline({ onComplete: done })
        .to(stubEl, { opacity: 0, duration: 0.25, ease: "none" })
        .to(stubEl, { opacity: 1, duration: 0.35, ease: "none" }, "+=0.6");
      return;
    }

    const row = isRow();
    gsap
      .timeline({ onComplete: done })
      .to(stubEl, {
        y: `+=${row ? 280 : 230}`,
        x: `+=${row ? 46 : 18}`,
        rotation: row ? 26 : -16,
        opacity: 0,
        duration: 0.8,
        ease: "power2.in",
      })
      .to(mainEl, { y: -5, duration: 0.12, ease: "power1.out", yoyo: true, repeat: 1 }, 0)
      .set(stubEl, { x: 0, y: row ? -18 : -26, rotation: row ? -3 : 2, opacity: 0 }, "+=0.45")
      .to(stubEl, { y: 0, rotation: 0, opacity: 1, duration: 0.75, ease: "back.out(1.7)" })
      .to(root, { scale: 1.012, duration: 0.12, ease: "power1.out", yoyo: true, repeat: 1 }, "-=0.25");
  }, [loadGsap]);

  useEffect(() => {
    const root = rootRef.current;
    const stubEl = stubRef.current;
    const grip = gripRef.current;
    if (!root || !stubEl || !grip) return;

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let lastDy = 0;
    let lastT = 0;
    let speed = 0; // px/ms, downward
    let holdTimer = 0;
    let touchArmed = false; // touch started on the stub, waiting for hold or a scroll

    const begin = (x: number, y: number) => {
      if (busy.current) return false;
      dragging = true;
      startX = x;
      startY = y;
      lastDy = 0;
      lastT = performance.now();
      speed = 0;
      root.classList.add("is-dragging");
      void loadGsap().then((gsap) =>
        gsap.set(stubEl, { transformOrigin: isRow() ? "0% 100%" : "100% 0%" }),
      );
      return true;
    };

    const move = (x: number, y: number) => {
      const gsap = gsapRef.current;
      if (!dragging || !gsap) return;
      const dy = Math.max(0, y - startY);
      const dx = x - startX;
      const now = performance.now();
      speed = (dy - lastDy) / Math.max(1, now - lastT);
      lastDy = dy;
      lastT = now;
      root.classList.toggle("is-torn", dy > 6);
      if (reduced()) return;
      const p = Math.min(dy / THRESHOLD, 1.35);
      if (isRow()) gsap.set(stubEl, { rotation: 9 * p, y: dy * 0.32, x: dx * 0.12 });
      else gsap.set(stubEl, { rotation: -5 * p, y: dy * 0.55, x: dx * 0.1 });
    };

    const end = () => {
      if (!dragging) return;
      dragging = false;
      suppressClick.current = lastDy > 6;
      if (suppressClick.current) window.setTimeout(() => (suppressClick.current = false), 0);
      const gsap = gsapRef.current;
      if (lastDy >= THRESHOLD || (lastDy > 40 && speed > 0.9)) {
        void tearOff();
        return;
      }
      root.classList.remove("is-dragging");
      if (!gsap) return;
      gsap.to(stubEl, {
        rotation: 0,
        x: 0,
        y: 0,
        duration: lastDy > 6 ? 0.6 : 0.2,
        ease: "elastic.out(1, 0.55)",
        onComplete: () => {
          if (!dragging && !busy.current) root.classList.remove("is-torn");
        },
      });
    };

    // Mouse and pen
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === "touch" || e.button !== 0) return;
      begin(e.clientX, e.clientY);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "touch") move(e.clientX, e.clientY);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType !== "touch") end();
    };

    // Touch: the tab grabs at once; the rest of the stub needs a short hold
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || busy.current) return;
      const t = e.touches[0];
      if (grip.contains(e.target as Node)) {
        begin(t.clientX, t.clientY);
        return;
      }
      touchArmed = true;
      startX = t.clientX;
      startY = t.clientY;
      window.clearTimeout(holdTimer);
      holdTimer = window.setTimeout(() => {
        if (!touchArmed) return;
        touchArmed = false;
        if (begin(startX, startY)) {
          try {
            navigator.vibrate?.(8);
          } catch {}
        }
      }, HOLD_MS);
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      if (touchArmed) {
        // Moved before the hold finished: it is a scroll, let the page have it
        if (Math.hypot(t.clientX - startX, t.clientY - startY) > 8) {
          touchArmed = false;
          window.clearTimeout(holdTimer);
        }
        return;
      }
      if (!dragging) return;
      if (e.cancelable) e.preventDefault();
      move(t.clientX, t.clientY);
    };
    const onTouchEnd = () => {
      touchArmed = false;
      window.clearTimeout(holdTimer);
      end();
    };

    stubEl.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    stubEl.addEventListener("touchstart", onTouchStart, { passive: true });
    stubEl.addEventListener("touchmove", onTouchMove, { passive: false });
    stubEl.addEventListener("touchend", onTouchEnd);
    stubEl.addEventListener("touchcancel", onTouchEnd);
    const stopMenu = (e: Event) => {
      if (dragging || touchArmed) e.preventDefault();
    };
    stubEl.addEventListener("contextmenu", stopMenu);

    return () => {
      window.clearTimeout(holdTimer);
      stubEl.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      stubEl.removeEventListener("touchstart", onTouchStart);
      stubEl.removeEventListener("touchmove", onTouchMove);
      stubEl.removeEventListener("touchend", onTouchEnd);
      stubEl.removeEventListener("touchcancel", onTouchEnd);
      stubEl.removeEventListener("contextmenu", stopMenu);
    };
  }, [loadGsap, tearOff]);

  return (
    <div ref={rootRef} className="pass-tear max-w-5xl mx-auto flex flex-col sm:flex-row">
      <div ref={mainRef} className="pass-main flex-1 p-6 sm:p-9">
        {main}
      </div>
      <div ref={stubRef} className="pass-stub sm:w-[50%] p-6 sm:p-9 flex flex-col justify-end overflow-hidden">
        <button
          ref={gripRef}
          type="button"
          onClick={() => {
            if (suppressClick.current) {
              suppressClick.current = false;
              return;
            }
            void tearOff();
          }}
          aria-label="Tear off the stub"
          title="Pull down to tear"
          className="pass-grip"
        >
          Tear
          <ArrowDown aria-hidden="true" className="h-4 w-4" />
        </button>
        {stub}
      </div>
    </div>
  );
}
