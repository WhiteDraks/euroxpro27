"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import Image from "next/image";
import { MapPin, X, ExternalLink } from "lucide-react";
import type { SiteContent } from "@/lib/content";

export type Place = SiteContent["exploreAntalya"]["attractions"]["items"][number];

type PlaceCardProps = {
  place: Place;
  /** The photo that was tapped: the card grows out of it and shrinks back into it. */
  origin: HTMLElement | null;
  /** Set to true to play the closing animation; onClosed runs when it ends. */
  closing: boolean;
  onClose: () => void;
  onClosed: () => void;
};

// Only transform and opacity are animated, so the browser can run every frame
// on the GPU (no repaints, no layout), which is what keeps it smooth on phones.

// A soft spring (damping 0.82): settles quickly with a barely visible overshoot.
const SPRING =
  "linear(0, 0.0325, 0.1118, 0.216, 0.3298, 0.4428, 0.5485, 0.6431, 0.725, 0.7938, 0.8501, 0.895, 0.93, 0.9565, 0.976, 0.9899, 0.9993, 1.0054, 1.0089, 1.0107, 1.0111, 1.0107, 1.0098, 1.0087, 1.0074, 1.0061, 1.005, 1.0039, 1.003, 1.0023, 1.0016, 1.0011, 1.0008, 1.0005, 1.0003, 1.0001, 1)";
const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const EASE_BACK = "cubic-bezier(0.32, 0.72, 0, 1)";
const springOrFallback = () =>
  typeof CSS !== "undefined" && CSS.supports("transition-timing-function", "linear(0, 1)") ? SPRING : EASE_OUT;
const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// The tapped photo shows the same image as the card, so it is hidden while the card stands in for it.
function hide(el: HTMLElement | null, hidden: boolean) {
  el?.style.setProperty("visibility", hidden ? "hidden" : "");
}

// The transform that puts the card's photo exactly on top of the tapped photo
// (both are 4:3), and the corner radius the photo needs there.
function fromOrigin(panel: HTMLElement, photo: HTMLElement, origin: HTMLElement) {
  const p = panel.getBoundingClientRect();
  const f = photo.getBoundingClientRect();
  const o = origin.getBoundingClientRect();
  const s = o.width / f.width;
  const dx = o.left - p.left - (f.left - p.left) * s;
  const dy = o.top - p.top - (f.top - p.top) * s;
  return { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${s})`, radius: `${18 / s}px` };
}

const PHOTO_OPEN_RADIUS = "22px 22px 0px 0px";

export function PlaceCard({ place, origin, closing, onClose, onClosed }: PlaceCardProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onClosedRef = useRef(onClosed);
  useEffect(() => {
    onClosedRef.current = onClosed;
  });

  // Opening: the photo flies from its place in the grid to the card on one
  // spring curve, and the text part fades up under it.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const photo = photoRef.current;
    const body = bodyRef.current;
    const backdrop = backdropRef.current;
    if (!panel || !photo || !body || !backdrop) return;
    closeRef.current?.focus({ preventScroll: true });

    if (reducedMotion() || !origin || !panel.animate) {
      panel.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: "ease-out" });
      backdrop.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: "ease-out" });
      return;
    }
    const start = fromOrigin(panel, photo, origin);
    hide(origin, true);
    backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: EASE_OUT });
    panel.animate([{ transform: start.transform }, { transform: "none" }], {
      duration: 680,
      easing: springOrFallback(),
    });
    photo.animate([{ borderRadius: start.radius }, { borderRadius: PHOTO_OPEN_RADIUS }], {
      duration: 320,
      easing: EASE_OUT,
    });
    body.animate(
      [
        { opacity: 0, transform: "translate3d(0, -24px, 0)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 520, delay: 120, easing: EASE_OUT, fill: "backwards" }
    );
    body.querySelectorAll<HTMLElement>("[data-in]").forEach((el, i) => {
      el.animate(
        [
          { opacity: 0, transform: "translate3d(0, 10px, 0)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 480, delay: 200 + i * 45, easing: EASE_OUT, fill: "backwards" }
      );
    });
  }, [origin]);

  // Closing: the text fades first, then the photo glides back into the grid.
  useEffect(() => {
    if (!closing) return;
    const panel = panelRef.current;
    const photo = photoRef.current;
    const body = bodyRef.current;
    const backdrop = backdropRef.current;
    const done = () => {
      hide(origin, false);
      onClosedRef.current();
    };
    if (!panel || !photo || !body || !backdrop || !panel.animate) {
      done();
      return;
    }
    if (reducedMotion() || !origin) {
      backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: "forwards" });
      const a = panel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: "forwards" });
      a.onfinish = done;
      a.oncancel = done;
      return;
    }
    panel.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    panel.scrollTop = 0;
    const end = fromOrigin(panel, photo, origin);
    body.animate(
      [
        { opacity: 1, transform: "none" },
        { opacity: 0, transform: "translate3d(0, -16px, 0)" },
      ],
      { duration: 200, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" }
    );
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: "ease-in-out", fill: "forwards" });
    photo.animate([{ borderRadius: PHOTO_OPEN_RADIUS }, { borderRadius: end.radius }], {
      duration: 300,
      delay: 160,
      easing: EASE_BACK,
      fill: "both",
    });
    const a = panel.animate([{ transform: "none" }, { transform: end.transform }], {
      duration: 460,
      easing: EASE_BACK,
      fill: "forwards",
    });
    a.onfinish = done;
    a.oncancel = done;
  }, [closing, origin]);

  // Escape closes. The page behind does not scroll while the card is open:
  // wheel and touch moves outside the card's own scrolling are stopped, rather
  // than hiding the page scrollbar, which would shift the layout mid-animation.
  useEffect(() => {
    const overlay = overlayRef.current;
    const panel = panelRef.current;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const block = (e: Event) => {
      if (!panel || !panel.contains(e.target as Node) || panel.scrollHeight <= panel.clientHeight) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    overlay?.addEventListener("wheel", block, { passive: false });
    overlay?.addEventListener("touchmove", block, { passive: false });
    return () => {
      window.removeEventListener("keydown", onKey);
      overlay?.removeEventListener("wheel", block);
      overlay?.removeEventListener("touchmove", block);
    };
  }, [onClose]);

  // Put the tapped photo back if the card goes away without the closing animation.
  useEffect(() => () => hide(origin, false), [origin]);

  const facts = (place.facts ?? []).filter(Boolean);
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name}, Antalya`)}`;

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6"
      data-lenis-prevent
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div ref={backdropRef} aria-hidden="true" className="absolute inset-0 bg-black/80 pointer-events-none" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="place-card-title"
        className="relative w-full max-w-[460px] max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] overflow-y-auto overscroll-contain rounded-[22px] origin-top-left will-change-transform [backface-visibility:hidden]"
      >
        <div ref={photoRef} className="aspect-[4/3] relative overflow-hidden rounded-t-[22px] bg-[#1C1A1A]">
          {/* Same quality and sizes as the grid photo, so the browser reuses the image it already has. */}
          <Image
            src={place.image}
            alt={place.name}
            fill
            quality={60}
            sizes="(max-width: 768px) 100vw, 33vw"
            loading="eager"
            className="object-cover object-center"
          />
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3 right-3 w-11 h-11 rounded-full bg-[#0C0C0C]/70 text-[#FBFAF4] flex items-center justify-center hover:bg-[#0C0C0C] outline-none focus-visible:ring-2 focus-visible:ring-[#F7E5D0]"
          >
            <X size={20} />
          </button>
        </div>

        <div ref={bodyRef} className="p-5 sm:p-6 bg-[#161414] rounded-b-[22px] will-change-[transform,opacity]">
          <p data-in className="text-sm text-[#E8938C]">
            {[place.category, place.period].filter(Boolean).join(" · ")}
          </p>
          <h3 id="place-card-title" data-in className="font-serif-title text-3xl text-[#FBFAF4] mt-1 leading-tight">
            {place.name}
          </h3>
          <p data-in className="text-base text-[#D4C4B3] mt-2">{place.description}</p>

          {facts.length > 0 && (
            <ul className="mt-5 border-t border-white/10">
              {facts.map((fact, i) => (
                <li key={i} data-in className="flex gap-3 py-3 border-b border-white/10 text-[15px] leading-relaxed text-[#FBFAF4]">
                  <span aria-hidden="true" className="mt-[0.6em] w-1.5 h-1.5 rounded-full bg-[#E8938C] shrink-0" />
                  <span>{fact}</span>
                </li>
              ))}
            </ul>
          )}

          <div data-in className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            {place.area && (
              <span className="inline-flex items-center gap-1.5 text-sm text-[#BCAF9F]">
                <MapPin size={15} className="text-[#E8938C]" /> {place.area}
              </span>
            )}
            <a
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 min-h-11 text-sm text-[#E8938C] font-semibold hover:underline"
            >
              Open in Google Maps <ExternalLink size={13} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
