"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import Image from "next/image";
import { MapPin, X, ExternalLink } from "lucide-react";
import type { SiteContent } from "@/lib/content";

export type Place = SiteContent["exploreAntalya"]["attractions"]["items"][number];

type PlaceCardProps = {
  place: Place;
  /** The photo that was tapped: it lifts out of the grid and flips over to show the card. */
  origin: HTMLElement | null;
  /** Set to true to play the closing animation; onClosed runs when it ends. */
  closing: boolean;
  onClose: () => void;
  onClosed: () => void;
};

// The flip, in two halves that meet edge-on (90°), where nothing is visible:
//  1. a copy of the tapped photo ("front") lifts out of the grid, flies to the
//     middle of the screen and turns to 90°;
//  2. the info card ("back") turns in from -90° to face the viewer.
// Closing plays it backwards. Only transform and opacity animate, so the
// browser runs every frame on the GPU (no layout, no repaints).

const PERSPECTIVE = "perspective(1600px)";
const HALF = 340; // ms for each half of the flip
const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const EASE_IN = "cubic-bezier(0.55, 0, 0.9, 0.4)";
const EASE_FLY = "cubic-bezier(0.33, 1, 0.68, 1)";
// A soft spring (damping 0.82) for the card landing: a barely visible settle.
const SPRING =
  "linear(0, 0.0325, 0.1118, 0.216, 0.3298, 0.4428, 0.5485, 0.6431, 0.725, 0.7938, 0.8501, 0.895, 0.93, 0.9565, 0.976, 0.9899, 0.9993, 1.0054, 1.0089, 1.0107, 1.0111, 1.0107, 1.0098, 1.0087, 1.0074, 1.0061, 1.005, 1.0039, 1.003, 1.0023, 1.0016, 1.0011, 1.0008, 1.0005, 1.0003, 1.0001, 1)";
const landing = () =>
  typeof CSS !== "undefined" && CSS.supports("transition-timing-function", "linear(0, 1)") ? SPRING : EASE_OUT;
const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const turned = (deg: number, z: number) => `${PERSPECTIVE} rotateY(${deg}deg) translateZ(${z}px)`;
// The card is tall, so it turns with a deeper perspective and no lift, or its
// near edge would swing past the top and bottom of a phone screen.
const cardTurned = (deg: number) => `perspective(2400px) rotateY(${deg}deg)`;

// The tapped photo is hidden while its flying copy stands in for it.
function hide(el: HTMLElement | null, hidden: boolean) {
  el?.style.setProperty("visibility", hidden ? "hidden" : "");
}

// Places the front copy in the middle of the card (full card width, 4:3) and
// returns the transform that puts it exactly over the tapped photo.
function placeFront(front: HTMLElement, panel: HTMLElement, origin: HTMLElement) {
  const p = panel.getBoundingClientRect();
  const w = p.width;
  const h = (w * 3) / 4;
  const top = p.top + (p.height - h) / 2;
  front.style.setProperty("left", `${p.left}px`);
  front.style.setProperty("top", `${top}px`);
  front.style.setProperty("width", `${w}px`);
  front.style.setProperty("height", `${h}px`);
  const o = origin.getBoundingClientRect();
  const s = o.width / w;
  const dx = o.left + o.width / 2 - (p.left + w / 2);
  const dy = o.top + o.height / 2 - (top + h / 2);
  return `translate3d(${dx}px, ${dy}px, 0) scale(${s})`;
}

export function PlaceCard({ place, origin, closing, onClose, onClosed }: PlaceCardProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const frontTurnRef = useRef<HTMLDivElement>(null);
  const frontShadeRef = useRef<HTMLDivElement>(null);
  const backShadeRef = useRef<HTMLDivElement>(null);
  const glareRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onClosedRef = useRef(onClosed);
  useEffect(() => {
    onClosedRef.current = onClosed;
  });

  // Opening.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const front = frontRef.current;
    const turn = frontTurnRef.current;
    const backdrop = backdropRef.current;
    if (!panel || !front || !turn || !backdrop) return;
    closeRef.current?.focus({ preventScroll: true });

    if (reducedMotion() || !origin || !panel.animate) {
      panel.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: "ease-out" });
      backdrop.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: "ease-out" });
      return;
    }

    const start = placeFront(front, panel, origin);
    hide(origin, true);
    front.style.setProperty("visibility", "visible");

    backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 480, easing: EASE_OUT });

    // Half 1: lift out, fly to the middle, turn to edge-on.
    front.animate([{ transform: start }, { transform: "none" }], { duration: HALF, easing: EASE_FLY, fill: "forwards" });
    turn.animate([{ transform: turned(0, 0) }, { transform: turned(90, 60) }], {
      duration: HALF,
      easing: EASE_IN,
      fill: "forwards",
    });
    frontShadeRef.current?.animate([{ opacity: 0 }, { opacity: 0.55 }], { duration: HALF, easing: EASE_IN, fill: "forwards" });

    // Half 2: the card turns in from the other side and settles.
    const back = panel.animate([{ transform: cardTurned(-90) }, { transform: cardTurned(0) }], {
      duration: 720,
      delay: HALF,
      easing: landing(),
      fill: "backwards",
    });
    back.onfinish = () => front.style.setProperty("visibility", "hidden");
    backShadeRef.current?.animate([{ opacity: 0.55 }, { opacity: 0 }], {
      duration: 360,
      delay: HALF,
      easing: EASE_OUT,
      fill: "backwards",
    });
    glareRef.current?.animate(
      [
        { transform: "translate3d(-110%, 0, 0)", opacity: 1 },
        { transform: "translate3d(110%, 0, 0)", opacity: 1 },
      ],
      { duration: 900, delay: HALF + 80, easing: "cubic-bezier(0.4, 0, 0.2, 1)" }
    );
    panel.querySelectorAll<HTMLElement>("[data-in]").forEach((el, i) => {
      el.animate(
        [
          { opacity: 0, transform: "translate3d(0, 12px, 0)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 460, delay: HALF + 180 + i * 50, easing: EASE_OUT, fill: "backwards" }
      );
    });
  }, [origin]);

  // Closing: the card turns away, the photo turns back and drops into the grid.
  useEffect(() => {
    if (!closing) return;
    const panel = panelRef.current;
    const front = frontRef.current;
    const turn = frontTurnRef.current;
    const backdrop = backdropRef.current;
    const done = () => {
      hide(origin, false);
      onClosedRef.current();
    };
    if (!panel || !front || !turn || !backdrop || !panel.animate) {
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

    for (const el of [panel, front]) el.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    panel.scrollTop = 0;
    const end = placeFront(front, panel, origin);
    front.style.setProperty("visibility", "visible");
    const T = 260; // the card's half, a little quicker on the way out

    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T + HALF, easing: "ease-in-out", fill: "forwards" });
    panel.animate([{ transform: cardTurned(0) }, { transform: cardTurned(-90) }], {
      duration: T,
      easing: EASE_IN,
      fill: "forwards",
    });
    backShadeRef.current?.animate([{ opacity: 0 }, { opacity: 0.55 }], { duration: T, easing: EASE_IN, fill: "forwards" });

    turn.animate([{ transform: turned(90, 60) }, { transform: turned(0, 0) }], {
      duration: HALF,
      delay: T,
      easing: EASE_OUT,
      fill: "both",
    });
    frontShadeRef.current?.animate([{ opacity: 0.55 }, { opacity: 0 }], {
      duration: HALF,
      delay: T,
      easing: EASE_OUT,
      fill: "both",
    });
    const fly = front.animate([{ transform: "none" }, { transform: end }], {
      duration: HALF + 60,
      delay: T - 40,
      easing: "cubic-bezier(0.32, 0.72, 0, 1)",
      fill: "both",
    });
    fly.onfinish = done;
    fly.oncancel = done;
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
  // Same quality and sizes as the grid photo, so the browser reuses the image it already has.
  const photo = (alt: string) => (
    <Image
      src={place.image}
      alt={alt}
      fill
      quality={60}
      sizes="(max-width: 768px) 100vw, 33vw"
      loading="eager"
      className="object-cover object-center"
    />
  );

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6"
      data-lenis-prevent
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div ref={backdropRef} aria-hidden="true" className="absolute inset-0 bg-black/80 pointer-events-none" />

      {/* Front of the card: a copy of the tapped photo that flies and turns over. */}
      <div ref={frontRef} aria-hidden="true" className="fixed z-10 pointer-events-none invisible will-change-transform">
        <div
          ref={frontTurnRef}
          className="absolute inset-0 rounded-[18px] overflow-hidden bg-[#1C1A1A] shadow-2xl will-change-transform [backface-visibility:hidden]"
        >
          {photo("")}
          <div ref={frontShadeRef} className="absolute inset-0 bg-black opacity-0" />
        </div>
      </div>

      {/* Back of the card: the info. */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="place-card-title"
        className="relative w-full max-w-[460px] max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] overflow-y-auto overscroll-contain rounded-[22px] bg-[#161414] border border-white/10 shadow-2xl will-change-transform [backface-visibility:hidden]"
      >
        <div className="aspect-[4/3] relative overflow-hidden bg-[#1C1A1A]">
          {photo(place.name)}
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

        <div className="p-5 sm:p-6">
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

        {/* Light on the card as it turns: a shade that lifts and a glare that sweeps across once. */}
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none">
          <div ref={backShadeRef} className="absolute inset-0 bg-black opacity-0" />
          <div
            ref={glareRef}
            className="absolute inset-0 opacity-0 bg-[linear-gradient(105deg,transparent_35%,rgba(255,255,255,0.16)_48%,rgba(255,255,255,0.05)_55%,transparent_65%)]"
          />
        </div>
      </div>
    </div>
  );
}
