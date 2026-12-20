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

const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Hides the tapped photo while the card stands in for it.
function hide(el: HTMLElement | null, hidden: boolean) {
  el?.style.setProperty("visibility", hidden ? "hidden" : "");
}

// Transform + clip that make the card's photo sit exactly on top of the tapped
// photo, with the rest of the card clipped away. Both photos are 4:3.
function fromOrigin(panel: HTMLElement, photo: HTMLElement, origin: HTMLElement) {
  const p = panel.getBoundingClientRect();
  const f = photo.getBoundingClientRect();
  const o = origin.getBoundingClientRect();
  const s = o.width / f.width;
  const dx = o.left - p.left - (f.left - p.left) * s;
  const dy = o.top - p.top - (f.top - p.top) * s;
  const bottom = Math.max(0, p.height - (f.top - p.top) - f.height);
  return {
    start: {
      transform: `translate(${dx}px, ${dy}px) scale(${s})`,
      clipPath: `inset(${f.top - p.top}px ${p.width - (f.left - p.left) - f.width}px ${bottom}px ${f.left - p.left}px round ${18 / s}px)`,
    },
    // Full size, but still only the photo: the text part unfolds after this.
    photoOnly: { transform: "none", clipPath: `inset(0px 0px ${bottom}px 0px round 22px)` },
  };
}

const FULL = { transform: "none", clipPath: "inset(0px 0px 0px 0px round 22px)" };

export function PlaceCard({ place, origin, closing, onClose, onClosed }: PlaceCardProps) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onClosedRef = useRef(onClosed);
  useEffect(() => {
    onClosedRef.current = onClosed;
  });

  // Opening: grow out of the tapped photo, then bring the text in.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const photo = photoRef.current;
    const backdrop = backdropRef.current;
    if (!panel || !photo || !backdrop) return;
    closeRef.current?.focus({ preventScroll: true });

    if (reducedMotion() || !origin || !panel.animate) {
      panel.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
      return;
    }
    const { start, photoOnly } = fromOrigin(panel, photo, origin);
    hide(origin, true);
    backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, easing: "ease-out" });
    panel.animate([start, { ...photoOnly, offset: 0.55 }, FULL], {
      duration: 640,
      easing: EASE,
    });
    panel.querySelectorAll<HTMLElement>("[data-in]").forEach((el, i) => {
      el.animate(
        [
          { opacity: 0, transform: "translateY(14px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 420, delay: 330 + i * 60, easing: EASE, fill: "backwards" }
      );
    });
  }, [origin]);

  // Closing: shrink back into the photo it came from.
  useEffect(() => {
    if (!closing) return;
    const panel = panelRef.current;
    const photo = photoRef.current;
    const backdrop = backdropRef.current;
    const done = () => {
      hide(origin, false);
      onClosedRef.current();
    };
    if (!panel || !photo || !backdrop || reducedMotion() || !origin || !panel.animate) {
      done();
      return;
    }
    panel.scrollTop = 0;
    const { start: end, photoOnly } = fromOrigin(panel, photo, origin);
    panel.querySelectorAll<HTMLElement>("[data-in]").forEach((el) => {
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" });
    });
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: "ease-in", fill: "forwards" });
    const a = panel.animate([FULL, { ...photoOnly, offset: 0.4 }, end], {
      duration: 460,
      easing: "cubic-bezier(0.4, 0, 0.2, 1)",
      fill: "forwards",
    });
    a.onfinish = done;
    a.oncancel = done;
  }, [closing, origin]);

  // Escape closes; the page behind does not scroll while the card is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      html.style.overflow = prev;
    };
  }, [onClose]);

  // Put the tapped photo back if the card goes away without the closing animation.
  useEffect(() => () => hide(origin, false), [origin]);

  const facts = (place.facts ?? []).filter(Boolean);
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name}, Antalya`)}`;

  return (
    <div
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
        className="relative w-full max-w-[460px] max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] overflow-y-auto overscroll-contain rounded-[22px] bg-[#161414] border border-white/10 shadow-2xl origin-top-left will-change-transform"
      >
        <div ref={photoRef} className="aspect-[4/3] relative overflow-hidden bg-[#1C1A1A]">
          <Image src={place.image} alt={place.name} fill quality={75} sizes="(max-width: 480px) 100vw, 460px" className="object-cover object-center" />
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
      </div>
    </div>
  );
}
