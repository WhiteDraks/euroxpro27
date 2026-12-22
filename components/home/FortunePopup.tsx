"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, X } from "lucide-react";

// ============================================================
// A small "tap for your coffee fortune" note. It slides up a few seconds
// after a page opens and takes the visitor to the fortune on the home page.
// - Closing it (or using it) hides it for the rest of the browser session.
// - It steps aside while the fortune itself is on screen, and on phones
//   while the merch note holds the same spot.
// ============================================================

const SESSION_KEY = "exp-fal-pop";
const DELAY_MS = 2500;
export const FORTUNE_ANCHOR = "kahve-fali";

const copy = {
  en: { title: "Fancy a coffee fortune?", cta: "Tap to read your cup", close: "Close" },
  tr: { title: "Falına bakalım mı?", cta: "Kahve falı için tıkla", close: "Kapat" },
};

function offPage(pathname: string) {
  return pathname.startsWith("/admin");
}

function Cup() {
  return (
    <svg viewBox="0 0 64 56" className="w-full h-full" aria-hidden="true">
      <g className="fp-steam" fill="none" stroke="#720000" strokeWidth="2.4" strokeLinecap="round">
        <path d="M24 16c-3-3 3-5 0-9" />
        <path d="M33 16c-3-3 3-5 0-9" />
      </g>
      {/* saucer */}
      <ellipse cx="30" cy="48" rx="24" ry="5" fill="#FBFAF4" stroke="#0C0C0C" strokeWidth="2.4" />
      {/* cup */}
      <path d="M14 22h32l-3 18a6 6 0 0 1-6 5H23a6 6 0 0 1-6-5z" fill="#720000" stroke="#0C0C0C" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M45 26h3a5 5 0 0 1 0 10h-4" fill="none" stroke="#0C0C0C" strokeWidth="2.4" />
      <path d="M18 29h24" stroke="#F7E5D0" strokeWidth="2" strokeDasharray="2 3" />
      <ellipse cx="30" cy="22" rx="16" ry="3" fill="#3B2314" stroke="#0C0C0C" strokeWidth="2.4" />
    </svg>
  );
}

export function FortunePopup() {
  const pathname = usePathname();
  const [lang, setLang] = useState<"en" | "tr">("en");
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(true);
  const [fortuneInView, setFortuneInView] = useState(false);
  const [merchShown, setMerchShown] = useState(false);
  const [isPhone, setIsPhone] = useState(false);

  // Language: the fortune's own choice first, then the browser's.
  useEffect(() => {
    try {
      const saved = localStorage.getItem("exp-fal-lang");
      if (saved === "tr" || saved === "en") setLang(saved);
      else if (navigator.language?.toLowerCase().startsWith("tr")) setLang("tr");
      setDone(sessionStorage.getItem(SESSION_KEY) === "1");
    } catch {
      setDone(false);
    }
    const mq = window.matchMedia("(max-width: 1023px)");
    const onMq = () => setIsPhone(mq.matches);
    onMq();
    mq.addEventListener("change", onMq);
    return () => mq.removeEventListener("change", onMq);
  }, []);

  // Wait a moment on each page before sliding up.
  useEffect(() => {
    setReady(false);
    if (offPage(pathname)) return;
    const id = window.setTimeout(() => setReady(true), DELAY_MS);
    return () => window.clearTimeout(id);
  }, [pathname]);

  // Hide while the fortune section is on screen.
  useEffect(() => {
    setFortuneInView(false);
    const el = document.getElementById(FORTUNE_ANCHOR);
    if (!el) return;
    // Arriving from another page: the page starts at the top, so go down
    // to the fortune once the home page has settled.
    let jump: number | undefined;
    if (window.location.hash === `#${FORTUNE_ANCHOR}`) {
      jump = window.setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 350);
    }
    const io = new IntersectionObserver(([e]) => setFortuneInView(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearTimeout(jump);
    };
  }, [pathname]);

  // Watch the merch note: on phones both would sit in the same place.
  useEffect(() => {
    setMerchShown(false);
    const el = document.querySelector(".merch-nudge");
    if (!el) return;
    const read = () => setMerchShown(el.getAttribute("aria-hidden") === "false");
    read();
    const mo = new MutationObserver(read);
    mo.observe(el, { attributes: true, attributeFilter: ["aria-hidden"] });
    return () => mo.disconnect();
  }, [pathname]);

  if (offPage(pathname)) return null;

  const shown = ready && !done && !fortuneInView && !(isPhone && merchShown);
  const t = copy[lang];

  const finish = () => {
    setDone(true);
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {}
  };

  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    finish();
    const el = document.getElementById(FORTUNE_ANCHOR);
    if (el) {
      e.preventDefault();
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      history.replaceState(null, "", `#${FORTUNE_ANCHOR}`);
    }
  };

  return (
    <aside
      aria-label={t.title}
      aria-hidden={!shown}
      lang={lang}
      className={`fortune-pop fixed z-40 left-2 right-2 bottom-[calc(72px+env(safe-area-inset-bottom))] lg:right-auto lg:left-6 lg:bottom-6 lg:w-[340px] transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.2,0.7,0.2,1)] ${
        shown ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0 pointer-events-none"
      }`}
    >
      <div className="relative flex items-center gap-3 rounded-2xl bg-[#FBFAF4] text-[#0C0C0C] border-2 border-[#0C0C0C] shadow-[4px_4px_0_#720000] pl-2 pr-1.5 py-1.5 lg:p-3">
        <span className="flex-shrink-0 w-12 h-11 lg:w-16 lg:h-14 rounded-xl bg-[#F7E5D0] border border-[#0C0C0C]/20 p-1">
          <Cup />
        </span>
        <Link href={`/#${FORTUNE_ANCHOR}`} onClick={go} tabIndex={shown ? 0 : -1} className="flex-1 min-w-0 py-1">
          <span className="block font-semibold text-[15px] leading-tight">{t.title}</span>
          <span className="mt-0.5 flex items-center gap-1 text-[13px] text-[#720000] font-semibold">
            {t.cta} <ArrowRight size={14} aria-hidden="true" />
          </span>
        </Link>
        <button
          type="button"
          onClick={finish}
          tabIndex={shown ? 0 : -1}
          aria-label={t.close}
          className="flex-shrink-0 w-11 h-11 flex items-center justify-center rounded-full text-[#0C0C0C]/60 hover:text-[#0C0C0C] lg:self-start lg:-mt-1.5 lg:-mr-1"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
