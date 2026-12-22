"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  CalendarDays, ChevronRight, Home, Landmark, Mail, Megaphone, MessageCircleQuestion, MoreHorizontal, Plane, ShoppingBag, Trophy, Users, X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MERCH_STORE_OPEN } from "@/lib/merch";

// ============================================================
// Navigation, following Apple's HIG: a translucent bar at the top,
// and on phones a tab bar at the bottom with the four main places
// plus "More", which opens a sheet with the rest.
// ============================================================

type NavItem = { href: string; label: string; icon: LucideIcon; wideOnly?: boolean };

const desktopLinks: NavItem[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/congress", label: "Congress", icon: CalendarDays },
  { href: "/explore-antalya", label: "Antalya", icon: Landmark },
  { href: "/delegate-guide", label: "Travel guide", icon: Plane },
  { href: "/faq", label: "Questions", icon: MessageCircleQuestion },
  { href: "/announcements", label: "News", icon: Megaphone },
  { href: "/team", label: "Team", icon: Users },
  // Only on wide screens: below 1280px the bar has no room for it
  // (the footer still links it there).
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy, wideOnly: true },
];

// Merch sits in the middle of the tab bar: we want people to find it.
const tabs: NavItem[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/congress", label: "Congress", icon: CalendarDays },
  { href: "/merch", label: "Merch", icon: ShoppingBag },
  { href: "/delegate-guide", label: "Travel", icon: Plane },
];

const moreLinks: NavItem[] = [
  { href: "/explore-antalya", label: "Antalya", icon: Landmark },
  { href: "/faq", label: "Questions", icon: MessageCircleQuestion },
  { href: "/announcements", label: "News", icon: Megaphone },
  { href: "/team", label: "Team", icon: Users },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/contact", label: "Contact us", icon: Mail },
];

export function Navbar() {
  const [moreOpen, setMoreOpen] = useState(false);
  const pathname = usePathname();
  const close = () => setMoreOpen(false);
  const inMore = moreLinks.some((l) => l.href === pathname);

  useEffect(() => {
    document.body.style.overflow = moreOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [moreOpen]);

  return (
    <>
      {/* ── Top bar ── */}
      <header className="fixed top-0 left-0 right-0 z-50 glass-bar border-b border-[#F7E5D0]/12">
        <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8" aria-label="Main">
          <div className="flex items-center justify-between h-14 lg:h-16 gap-4">
            <Link href="/" onClick={close} className="flex flex-shrink-0 items-center py-1" aria-label="EUROXPRO'27 home">
              <Image
                src="/images/euroxpro-logo-light.png"
                alt="EUROXPRO Türkiye"
                width={146}
                height={45}
                loading="eager"
                className="h-9 lg:h-10 w-auto object-contain"
              />
            </Link>

            <div className="hidden lg:flex items-center gap-1">
              {desktopLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "px-2 xl:px-3.5 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors",
                    link.wideOnly && "hidden xl:inline",
                    pathname === link.href ? "text-white underline decoration-[#E8938C] decoration-2 underline-offset-[6px]" : "text-[#F2DCC2]/80 hover:text-white"
                  )}
                >
                  {link.label}
                </Link>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/"
                onClick={close}
                aria-label="Home"
                aria-current={pathname === "/" ? "page" : undefined}
                className={cn(
                  "lg:hidden w-9 h-9 flex items-center justify-center rounded-full border border-[#F7E5D0]/25 transition-colors",
                  pathname === "/" ? "text-[#E8938C]" : "text-[#F7E5D0] hover:text-white"
                )}
              >
                <Home size={18} aria-hidden="true" />
              </Link>
              <Link
                href="/contact"
                onClick={close}
                className="hidden lg:inline-flex items-center px-2 xl:px-4 h-10 rounded-full text-sm font-medium text-[#F2DCC2]/80 hover:text-white transition-colors"
              >
                Contact
              </Link>
              <Link
                href="/merch"
                onClick={close}
                aria-current={pathname === "/merch" ? "page" : undefined}
                className="inline-flex flex-shrink-0 whitespace-nowrap items-center gap-2 px-4 lg:px-5 h-9 lg:h-10 rounded-full bg-[#720000] text-[#FBFAF4] text-sm font-semibold border border-[#F7E5D0]/25 hover:bg-[#8a0f0f] transition-colors"
              >
                <ShoppingBag size={16} aria-hidden="true" />
                {MERCH_STORE_OPEN ? (
                  <><span className="max-[359px]:hidden">Shop merch</span><span className="min-[360px]:hidden">Merch</span></>
                ) : (
                  // Store not open yet (lib/merch.ts): the button stays, marked "Soon".
                  <>Merch<span className="max-[359px]:hidden rounded-full bg-[#F7E5D0] text-[#720000] text-[11px] font-bold uppercase tracking-wide px-1.5 py-0.5 leading-none">Soon</span></>
                )}
              </Link>
            </div>
          </div>
        </nav>
      </header>

      {/* ── Phone tab bar ── */}
      <nav
        className={cn(
          "lg:hidden fixed bottom-0 left-0 right-0 z-50 glass-bar border-t border-white/10 pb-[env(safe-area-inset-bottom)]",
          // The content editor has its own save bar at the bottom.
          pathname.startsWith("/admin") && "hidden"
        )}
        aria-label="Tabs"
      >
        <ul className="grid grid-cols-5 h-[64px]">
          {tabs.map(({ href, label, icon: Icon }) => {
            const active = pathname === href && !moreOpen;
            const shop = href === "/merch";
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={close}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "h-full flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                    active ? "text-[#E8938C]" : "text-[#BCAF9F]"
                  )}
                >
                  {shop ? (
                    <span className={cn("relative w-11 h-7 -my-0.5 rounded-full flex items-center justify-center", active ? "bg-[#E8938C] text-[#0C0C0C]" : "bg-[#720000] text-[#FBFAF4]")}>
                      <Icon size={18} strokeWidth={2.2} aria-hidden="true" />
                      {!MERCH_STORE_OPEN && (
                        <span className="absolute -top-1.5 -right-3 rounded-full bg-[#F7E5D0] text-[#720000] border border-[#0C0C0C] text-[11px] font-bold uppercase tracking-normal px-1 py-px leading-none">Soon</span>
                      )}
                    </span>
                  ) : (
                    <Icon size={24} strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                  )}
                  <span className={cn(shop && !active && "text-[#F7E5D0]")}>{label}</span>
                  {shop && !MERCH_STORE_OPEN && <span className="sr-only">(coming soon)</span>}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              onClick={() => setMoreOpen(!moreOpen)}
              aria-expanded={moreOpen}
              aria-controls="more-sheet"
              className={cn(
                "w-full h-full flex flex-col items-center justify-center gap-1 text-[11px] font-medium",
                moreOpen || inMore ? "text-[#E8938C]" : "text-[#BCAF9F]"
              )}
            >
              {moreOpen ? <X size={24} aria-hidden="true" /> : <MoreHorizontal size={24} aria-hidden="true" />}
              More
            </button>
          </li>
        </ul>
      </nav>

      {/* ── "More" sheet (phones) ── */}
      <div
        className={cn(
          "lg:hidden fixed inset-0 z-40 transition-opacity duration-200",
          moreOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        aria-hidden={!moreOpen}
      >
        <div className="absolute inset-0 bg-black/60" onClick={close} />
        <div
          id="more-sheet"
          className={cn(
            "absolute left-2 right-2 bottom-[calc(72px+env(safe-area-inset-bottom))] rounded-[18px] bg-[#1C1A1A] border border-white/10 p-2 transition-transform duration-300",
            moreOpen ? "translate-y-0" : "translate-y-6"
          )}
        >
          <ul className="divide-y divide-white/10">
            {moreLinks.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={close}
                  tabIndex={moreOpen ? 0 : -1}
                  className="flex items-center gap-4 px-3 py-3.5 text-[17px] text-white"
                >
                  <span className="w-9 h-9 rounded-full border-2 border-[#F7E5D0]/70 flex items-center justify-center flex-shrink-0">
                    <Icon size={17} className="text-[#F7E5D0]" aria-hidden="true" />
                  </span>
                  <span className="flex-1">{label}</span>
                  <ChevronRight size={18} className="text-white/40" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
