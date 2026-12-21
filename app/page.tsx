import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { siteConfig } from "@/lib/config";
import { content } from "@/lib/content";
import { announcements } from "@/lib/announcements";
import { formatDate } from "@/lib/utils";
import { Countdown } from "@/components/common/Countdown";
import { EventStructuredData } from "@/components/common/EventStructuredData";
import { PenCircle, PenUnderline } from "@/components/brand/Marks";
import { TearablePass } from "@/components/home/TearablePass";
import { TileHero } from "@/components/brand/TileHero";
import { CoffeeFortune } from "@/components/home/CoffeeFortune";
import { MerchMockup, type MockupKind } from "@/components/merch/MerchMockup";
import { MERCH_STORE_OPEN } from "@/lib/merch";
import { products } from "@/lib/products";

export const metadata: Metadata = {
  title: {
    absolute: `${siteConfig.name} — Antalya, Türkiye | 31 March – 4 April 2027`,
  },
  description: siteConfig.shortDescription,
  alternates: { canonical: "/" },
};

// Each print leans a little differently, like photos pinned by hand.
const tilts = ["-rotate-[4deg]", "rotate-[3deg] lg:mt-16", "-rotate-[2deg] lg:mt-6"];

// Luggage tags swing a little, each its own way.
const tagTilts = ["-rotate-[3deg]", "rotate-[2deg] mt-6", "rotate-[1.5deg]", "-rotate-[2deg] mt-6", "-rotate-[1deg]", "rotate-[3deg] mt-6"];

// Three pieces shown on the home merch shelf (prices from the catalogue).
const pick = (id: string) => products.find((p) => p.id === id);
const merchPicks = [
  { id: "hoodie-navy", kind: "hoodie", color: "#720000", name: "Hoodie" },
  { id: "tshirt-white", kind: "tee", color: "#0C0C0C", name: "Tee" },
  { id: "tote-bag", kind: "tote", color: "#F2DCC2", name: "Tote" },
].flatMap((m) => {
  const p = pick(m.id);
  return p ? [{ ...m, kind: m.kind as MockupKind, price: p.price }] : [];
});

const dayMonth = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default function HomePage() {
  const { hero, countdown, tiles, city, news } = content.home;
  const latest = announcements.slice(0, 3);

  // The last word of the title gets a pen circle around it.
  const words = hero.title.trim().split(/\s+/);
  const last = words.pop() ?? "";
  const travel = tiles.items.find((t) => t.link === "/delegate-guide");

  return (
    <div className="pt-14 lg:pt-16 bg-black text-[#FBFAF4]">
      <EventStructuredData />

      {/* ── 1. HERO: an İznik tile medallion, tulips opening, the title written over it. ── */}
      <section className="relative min-h-[86svh] lg:min-h-[88vh] flex items-end overflow-hidden">
        <TileHero />
        {/* legibility: darken only where the words sit */}
        <div aria-hidden="true" className="absolute inset-0 hidden lg:block pointer-events-none bg-[linear-gradient(90deg,rgba(12,12,12,0.85)_0%,rgba(12,12,12,0.4)_45%,rgba(12,12,12,0)_70%),linear-gradient(180deg,rgba(12,12,12,0)_60%,#0C0C0C_100%)]" />
        <div aria-hidden="true" className="grain-layer" />

        <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pointer-events-none [&_a]:pointer-events-auto [&_p]:pointer-events-auto pt-[calc(min(84vw,420px)+40px)] lg:pt-0 pb-28 sm:pb-36">
          <h1 className="rise text-[clamp(3.7rem,16vw,11rem)] leading-[0.84] tracking-[-0.03em] max-w-[11ch]">
            {words.join(" ")}{" "}
            <span className="relative inline-block whitespace-nowrap">
              {last}
              <PenCircle className="absolute -left-[6%] -top-[14%] w-[112%] h-[128%] text-[#E8938C]" />
            </span>
          </h1>
          <div className="rise rise-3 mt-8 flex flex-col sm:flex-row sm:items-end gap-6 sm:gap-10">
            <p className="text-lg sm:text-xl text-[#F7E5D0] max-w-sm leading-relaxed">{hero.text}</p>
            <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
              <Link
                href="/congress"
                className="inline-flex items-center rounded-full bg-[#F7E5D0] text-[#0C0C0C] font-semibold text-[17px] px-7 h-[54px] hover:bg-[#FBFAF4] transition-colors"
              >
                {hero.button}
              </Link>
              {travel && (
                <Link href="/delegate-guide" className="pen-hover relative font-semibold text-[17px] text-[#FBFAF4] py-2">
                  {travel.title}
                  <PenUnderline className="absolute left-0 -bottom-0.5 w-full h-3 text-[#E8938C]" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── 2. THE PASS: dates and countdown as a delegate ticket, torn at the dashed line ── */}
      <section className="relative z-10 -mt-20 sm:-mt-24 px-4 sm:px-6 lg:px-8 overflow-x-clip">
        <div className="reveal relative z-20">
          <TearablePass
            main={
              <>
                <div className="flex items-baseline justify-between gap-4">
                  <p className="font-serif-title text-2xl sm:text-3xl">Delegate pass</p>
                  <p className="text-sm text-[#0C0C0C]/60">{siteConfig.name}</p>
                </div>
                <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 text-[15px]">
                  <div>
                    <dt className="text-[13px] text-[#0C0C0C]/55">From</dt>
                    <dd className="mt-0.5 font-semibold">Your committee, anywhere in Europe</dd>
                  </div>
                  <div>
                    <dt className="text-[13px] text-[#0C0C0C]/55">To</dt>
                    <dd className="mt-0.5 font-semibold">AYT · {siteConfig.venueCity}</dd>
                  </div>
                  <div>
                    <dt className="text-[13px] text-[#0C0C0C]/55">Arrive</dt>
                    <dd className="mt-0.5 font-serif-title text-2xl">{dayMonth(siteConfig.startDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-[13px] text-[#0C0C0C]/55">Leave</dt>
                    <dd className="mt-0.5 font-serif-title text-2xl">{dayMonth(siteConfig.endDate)} {siteConfig.endDate.getUTCFullYear()}</dd>
                  </div>
              </dl>
              </>
            }
            stub={
              <>
                <Image
                  src="/images/euroxpro-mark.png"
                  alt=""
                  width={480}
                  height={427}
                  draggable={false}
                  className="pointer-events-none absolute -right-6 -top-4 w-36 h-auto rotate-[14deg] opacity-[0.13] mix-blend-multiply grayscale"
                />
                <Countdown tone="ink" start={siteConfig.startDate.toISOString()} end={siteConfig.endDate.toISOString()} labels={countdown} />
              </>
            }
          />
        </div>
        {hero.themeNote && <p className="max-w-5xl mx-auto mt-4 text-xs text-[#BCAF9F]">{hero.themeNote}</p>}
      </section>

      {/* ── 3. WHAT DO YOU NEED? Luggage tags hung on a bordeaux band, one per part of the site ── */}
      <section className="riso-red mt-20 sm:mt-28 border-y-2 border-[#0C0C0C] overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <h2 className="reveal text-[clamp(2.6rem,9vw,5.5rem)] leading-[0.92] tracking-[-0.02em] text-[#FBFAF4] max-w-[12ch]">{tiles.title}</h2>
          <ul className="mt-10 sm:mt-14 grid grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-10 sm:gap-x-8 sm:gap-y-14">
            {tiles.items.map((t, i) => (
              <li key={t.link} className={`reveal tilt relative ${tagTilts[i % tagTilts.length]}`}>
                <span className="luggage-string" aria-hidden="true" />
                <Link href={t.link} className="luggage-tag group block">
                  <span className="luggage-hole" aria-hidden="true" />
                  <span className="block font-serif-title text-[1.6rem] leading-[1.02] sm:text-4xl lg:text-[2.6rem] text-[#0C0C0C] [overflow-wrap:anywhere]">{t.title}</span>
                  <span className="mt-2 sm:mt-3 block text-[13px] sm:text-[15px] leading-snug text-[#0C0C0C]/65">{t.text}</span>
                  <span className="mt-4 sm:mt-6 flex items-center justify-between gap-2 border-t-2 border-dashed border-[#0C0C0C]/25 pt-3 text-[12px] sm:text-[13px] font-semibold text-[#720000]">
                    <span>{siteConfig.name}</span>
                    <Image src="/images/euroxpro-mark.png" alt="" width={48} height={43} className="w-5 sm:w-6 h-auto opacity-70 mix-blend-multiply transition-transform duration-300 group-hover:rotate-[20deg]" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── 4. ANTALYA: prints taped to the page ── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-28">
        <div className="reveal grid lg:grid-cols-12 gap-x-10 gap-y-5 items-end">
          <h2 className="lg:col-span-7 text-[clamp(4rem,14vw,8.5rem)] leading-[0.85] tracking-[-0.03em]">{city.title}</h2>
          <div className="lg:col-span-5 lg:pb-3">
            <p className="text-lg sm:text-xl text-[#F7E5D0]/85 max-w-sm leading-relaxed">{city.text}</p>
            <Link href="/explore-antalya" className="pen-hover relative mt-4 inline-block font-semibold text-[17px] py-1">
              {city.button}
              <PenUnderline className="absolute left-0 -bottom-1 w-full h-3 text-[#E8938C]" />
            </Link>
          </div>
        </div>

        <ul className="mt-14 sm:mt-20 -mx-4 px-6 sm:mx-0 sm:px-0 flex lg:grid lg:grid-cols-3 gap-6 sm:gap-10 overflow-x-auto lg:overflow-visible snap-x snap-mandatory pt-4 pb-10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {city.items.map((item, i) => (
            <li key={i} className={`reveal tilt snap-center flex-shrink-0 w-[74%] sm:w-[46%] lg:w-auto ${tilts[i % tilts.length]}`}>
              <Link href="/explore-antalya" className="print relative block">
                <span className="tape" aria-hidden="true" />
                <span className="relative block aspect-[4/5] overflow-hidden bg-[#1C1A1A]">
                  <Image src={item.image} alt={item.imageAlt} fill quality={60} sizes="(max-width: 1024px) 75vw, 30vw" className="object-cover object-center" />
                </span>
                <span className="block px-1 pt-3 pb-4 font-serif-title text-lg sm:text-xl leading-tight text-[#0C0C0C]">{item.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ── 5. MERCH: three pieces on a cream shelf, one button to the store ── */}
      <section className="paper mt-10 sm:mt-16 border-y-2 border-[#0C0C0C] overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 grid lg:grid-cols-12 gap-x-10 gap-y-10 items-center">
          <div className="reveal lg:col-span-5">
            {!MERCH_STORE_OPEN && (
              <span className="sticker mb-6 px-4 py-1.5 text-sm font-semibold">Coming soon</span>
            )}
            <h2 className="text-[clamp(3rem,10vw,6rem)] leading-[0.88] tracking-[-0.03em] text-[#0C0C0C]">
              Wear the{" "}
              <span className="relative inline-block whitespace-nowrap">
                congress
                <PenUnderline className="absolute left-0 -bottom-2 w-full h-4 text-[#720000]" />
              </span>
            </h2>
            <p className="mt-6 text-lg text-[#0C0C0C]/75 max-w-sm leading-relaxed">
              {MERCH_STORE_OPEN
                ? "Hoodies, tees and totes in bordeaux and cream. Pre-order now, pay when you pick them up in Antalya."
                : "Hoodies, tees and totes in bordeaux and cream. The store opens soon."}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
              <Link
                href="/merch"
                className="inline-flex items-center rounded-full bg-[#720000] text-[#FBFAF4] font-semibold text-[17px] px-7 h-[54px] border-2 border-[#0C0C0C] shadow-[4px_4px_0_#0C0C0C] hover:bg-[#8a0f0f] transition-colors"
              >
                {MERCH_STORE_OPEN ? "Shop merch" : "Coming soon"}
              </Link>
              {MERCH_STORE_OPEN && (
                <Link href="/merch#all-items" className="pen-hover relative font-semibold text-[17px] text-[#0C0C0C] py-2">
                  See all pieces
                  <PenUnderline className="absolute left-0 -bottom-0.5 w-full h-3 text-[#720000]" />
                </Link>
              )}
            </div>
          </div>
          <ul className="lg:col-span-7 grid grid-cols-3 gap-3 sm:gap-6">
            {merchPicks.map((m, i) => (
              <li key={m.kind} className={`reveal tilt ${tilts[i % tilts.length]}`}>
                <Link href="/merch" className="group block rounded-[18px] bg-[#FBFAF4] border-2 border-[#0C0C0C] p-2 sm:p-4">
                  <MerchMockup kind={m.kind} color={m.color} label={m.name} className="w-full h-auto transition-transform duration-300 group-hover:scale-105" />
                  <span className="mt-1 flex items-baseline justify-between gap-2 text-[#0C0C0C]">
                    <span className="font-serif-title text-base sm:text-xl leading-tight">{m.name}</span>
                    <span className="text-[13px] sm:text-[15px] font-semibold text-[#720000]">{MERCH_STORE_OPEN ? `€${m.price}` : "Soon"}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── 6. COFFEE FORTUNE: stir the cup, turn it over, read the grounds ── */}
      <div className="mt-10 sm:mt-16">
        <CoffeeFortune />
      </div>

      {/* ── 7. NEWS: a plain dated list ── */}
      {latest.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-24 pb-20 sm:pb-28 grid lg:grid-cols-12 gap-x-10 gap-y-6">
          <div className="reveal lg:col-span-4">
            <h2 className="text-5xl sm:text-6xl">{news.title}</h2>
            <Link href="/announcements" className="pen-hover relative mt-4 inline-block font-semibold text-[#E8938C] py-1">
              {news.linkText}
              <PenUnderline className="absolute left-0 -bottom-1 w-full h-3 text-[#E8938C]" />
            </Link>
          </div>
          <ul className="reveal lg:col-span-8 border-t border-[#F7E5D0]/25">
            {latest.map((a) => (
              <li key={a.id} className="border-b border-[#F7E5D0]/25">
                <Link href="/announcements" className="group grid sm:grid-cols-[150px_1fr] items-baseline gap-x-6 gap-y-1 py-5 sm:py-6">
                  <time dateTime={a.publishedAt} className="text-sm text-[#BCAF9F]">{formatDate(a.publishedAt)}</time>
                  <span className="font-serif-title text-xl sm:text-2xl leading-snug group-hover:text-[#E8938C] transition-colors">{a.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
