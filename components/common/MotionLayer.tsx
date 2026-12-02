"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// ============================================================
// Site-wide motion, kept in one small place (GSAP + Lenis):
//  - Lenis gives mouse-wheel / trackpad scrolling a smooth glide.
//    Phones keep their own native scrolling (it already feels right
//    and is faster), so mobile behaviour does not change.
//  - GSAP ScrollTrigger drives the scroll effects:
//      `.reveal`             fades and rises in (children of
//                            `[data-stagger]` follow one by one);
//      `[data-parallax-img]` the photo inside drifts slowly;
//      `[data-spin]`         turns a little while you scroll past.
//  - cards with `.spot` get a soft light that follows the pointer.
// GSAP and Lenis load after the page is interactive, in their own
// chunk. Nothing runs for people who ask their device for less
// motion, and without JavaScript everything is simply visible.
// ============================================================

type Lenis = import("lenis").default;

let lenis: Lenis | null = null;

export function MotionLayer() {
  const pathname = usePathname();

  // Start GSAP + Lenis once.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    let stop = () => {};

    (async () => {
      const [{ gsap }, { ScrollTrigger }, { default: LenisCtor }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
        import("lenis"),
      ]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      document.documentElement.classList.add("motion");

      // Admin keeps plain browser scrolling (long forms, text areas).
      if (!location.pathname.startsWith("/admin")) {
        lenis = new LenisCtor({ duration: 1.1, anchors: true, autoRaf: false });
        lenis.on("scroll", ScrollTrigger.update);
      }
      const tick = (time: number) => lenis?.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);

      const seen = new WeakSet<Element>();
      const setup = () => {
        const fresh = gsap.utils.toArray<HTMLElement>(".reveal:not(.in)").filter((el) => !seen.has(el));
        fresh.forEach((el) => seen.add(el));
        if (fresh.length) {
          ScrollTrigger.batch(fresh, {
            start: "top 92%",
            once: true,
            onEnter: (batch) =>
              gsap.to(batch, {
                opacity: 1,
                y: 0,
                filter: "blur(0px)",
                duration: 0.9,
                ease: "power3.out",
                stagger: 0.08,
                overwrite: true,
                onComplete() {
                  for (const t of this.targets() as HTMLElement[]) t.classList.add("in");
                },
              }),
          });
        }
        gsap.utils.toArray<HTMLElement>("[data-parallax-img]").forEach((box) => {
          if (seen.has(box)) return;
          seen.add(box);
          const img = box.querySelector("img");
          if (!img) return;
          gsap.fromTo(
            img,
            { yPercent: -5, scale: 1.12 },
            { yPercent: 5, scale: 1.12, ease: "none", scrollTrigger: { trigger: box, start: "top bottom", end: "bottom top", scrub: true } }
          );
        });
        gsap.utils.toArray<HTMLElement>("[data-spin]").forEach((el) => {
          if (seen.has(el)) return;
          seen.add(el);
          gsap.to(el, { rotate: 18, ease: "none", scrollTrigger: { trigger: el.parentElement ?? el, start: "top top", end: "bottom top", scrub: true } });
        });
      };

      setup();
      // Content that appears later (tabs, filters, new pages).
      let queued = false;
      const mo = new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
          queued = false;
          setup();
          ScrollTrigger.refresh();
        });
      });
      mo.observe(document.body, { childList: true, subtree: true });

      stop = () => {
        mo.disconnect();
        gsap.ticker.remove(tick);
        ScrollTrigger.getAll().forEach((t) => t.kill());
        lenis?.destroy();
        lenis = null;
      };
    })();

    return () => {
      cancelled = true;
      stop();
    };
  }, []);

  // A new page starts at the top.
  useEffect(() => {
    lenis?.scrollTo(0, { immediate: true, force: true });
  }, [pathname]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const card = (e.target as Element | null)?.closest?.(".spot") as HTMLElement | null;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => document.removeEventListener("pointermove", onMove);
  }, []);

  return null;
}
