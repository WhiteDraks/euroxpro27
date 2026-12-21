"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ShoppingBag, X } from "lucide-react";
import { MerchMockup } from "@/components/merch/MerchMockup";
import { MERCH_STORE_OPEN } from "@/lib/merch";

// ============================================================
// Small, quiet nudges towards /merch on every other page:
// - MerchNudge: a slim note that slides up once the visitor has scrolled a
//   bit. Closing it hides it for a few days (saved in localStorage).
// - MerchBand: a bordeaux strip just above the footer.
// Neither shows on /merch itself or in the content editor.
// ============================================================

const HIDE_KEY = "exp-merch-nudge";
const HIDE_DAYS = 3;

function offPage(pathname: string) {
  return pathname.startsWith("/merch") || pathname.startsWith("/admin");
}

function hiddenForNow() {
  try {
    return Date.now() < Number(localStorage.getItem(HIDE_KEY) || 0);
  } catch {
    return false;
  }
}

export function MerchNudge() {
  const pathname = usePathname();
  // The page it slid up on; it starts hidden again on every new page.
  const [shownOn, setShownOn] = useState<string | null>(null);
  // Step aside at the bottom: the footer has its own merch strip.
  const [atFooter, setAtFooter] = useState(false);
  const shown = shownOn === pathname && !atFooter;

  useEffect(() => {
    const seen = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) seen.add(e.target);
        else seen.delete(e.target);
      }
      setAtFooter(seen.size > 0);
    });
    document.querySelectorAll(".merch-band, .site-footer").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);

  useEffect(() => {
    if (offPage(pathname)) return;
    // Wait until they have looked around: past most of the first screen,
    // so the home hero and countdown are never covered.
    const onScroll = () => {
      if (window.scrollY > window.innerHeight * 0.9) {
        window.removeEventListener("scroll", onScroll);
        if (!hiddenForNow()) setShownOn(pathname);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  if (offPage(pathname)) return null;

  const dismiss = () => {
    setShownOn(null);
    try {
      localStorage.setItem(HIDE_KEY, String(Date.now() + HIDE_DAYS * 864e5));
    } catch {}
  };

  return (
    <aside
      aria-label="Merch"
      aria-hidden={!shown}
      className={`merch-nudge fixed z-40 left-2 right-2 bottom-[calc(72px+env(safe-area-inset-bottom))] lg:left-auto lg:right-6 lg:bottom-6 lg:w-[360px] transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.2,0.7,0.2,1)] ${
        shown ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0 pointer-events-none"
      }`}
    >
      <div className="relative flex items-center gap-3 rounded-2xl bg-[#F7E5D0] text-[#0C0C0C] border-2 border-[#0C0C0C] shadow-[4px_4px_0_#0C0C0C] pl-2 pr-1.5 py-1.5 lg:p-3">
        <span aria-hidden="true" className="flex-shrink-0 w-12 h-10 lg:w-20 lg:h-16 rounded-xl bg-[#FBFAF4] border border-[#0C0C0C]/20 flex items-center justify-center overflow-hidden">
          <MerchMockup kind="hoodie" color="#0C0C0C" label="" className="w-[130%] h-auto" />
        </span>
        <Link href="/merch" tabIndex={shown ? 0 : -1} className="flex-1 min-w-0 py-1">
          <span className="block font-semibold text-[15px] leading-tight">{MERCH_STORE_OPEN ? "The congress hoodie is here" : "Congress merch is on its way"}</span>
          <span className="mt-0.5 flex items-center gap-1 text-[13px] text-[#720000] font-semibold">
            {MERCH_STORE_OPEN ? "Pre-order, pay later" : "Coming soon"} <ArrowRight size={14} aria-hidden="true" />
          </span>
        </Link>
        <button
          type="button"
          onClick={dismiss}
          tabIndex={shown ? 0 : -1}
          aria-label="Close"
          className="flex-shrink-0 w-11 h-11 flex items-center justify-center rounded-full text-[#0C0C0C]/60 hover:text-[#0C0C0C] lg:self-start lg:-mt-1.5 lg:-mr-1"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}

export function MerchBand() {
  const pathname = usePathname();
  if (offPage(pathname)) return null;
  return (
    <section aria-label="Merch store" className="merch-band riso-red border-t-2 border-[#0C0C0C] text-[#FBFAF4]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className="hidden sm:flex flex-shrink-0 w-20 h-16 items-center justify-center">
            <MerchMockup kind="tee" color="#F7E5D0" label="" className="w-full h-auto" />
          </span>
          <p className="font-serif-title text-3xl sm:text-4xl leading-[1.02]">
            Take Antalya home with you.
          </p>
        </div>
        <Link
          href="/merch"
          className="nudge self-start sm:self-auto inline-flex items-center gap-2 rounded-full bg-[#F7E5D0] text-[#0C0C0C] font-semibold text-[16px] px-6 h-[50px] hover:bg-[#FBFAF4] transition-colors whitespace-nowrap"
        >
          <ShoppingBag size={18} aria-hidden="true" /> {MERCH_STORE_OPEN ? "Shop merch" : "Merch coming soon"} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
