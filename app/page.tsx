import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { siteConfig } from "@/lib/config";
import { content } from "@/lib/content";
import { announcements } from "@/lib/announcements";
import { formatDate } from "@/lib/utils";
import { Countdown } from "@/components/common/Countdown";
import { EventStructuredData } from "@/components/common/EventStructuredData";
import { PenCircle, PenUnderline, Perforation } from "@/components/brand/Marks";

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

      {/* ── 1. HERO: the city first. A full-bleed photo with the title written over it. ── */}
      <section className="relative min-h-[86svh] lg:min-h-[88vh] flex items-end overflow-hidden">
        <div data-parallax-img className="absolute inset-0 sleeve">
          <Image src={hero.image} alt={hero.imageAlt} fill preload quality={70} sizes="100vw" className="object-cover object-center" />
        </div>
        {/* legibility: darken only where the words sit */}
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(12,12,12,0.35)_0%,rgba(12,12,12,0)_30%,rgba(12,12,12,0.55)_62%,#0C0C0C_100%)]" />
        <div aria-hidden="true" className="leak right-[-8%] top-[-6%] w-[70%] max-w-[720px] aspect-[10/7] opacity-70" />
        <div aria-hidden="true" className="grain-layer" />

        <div className="absolute right-4 sm:right-8 top-6 sm:top-10 rotate-[9deg] w-[78px] sm:w-[112px] aspect-square rounded-[24px] bg-[#0C0C0C] border-2 border-[#F7E5D0] grid place-items-center">
          <Image src="/images/euroxpro-mark.png" alt="" width={480} height={427} className="w-[70%] h-auto" />
        </div>

        <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-28 sm:pb-36">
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
      <section className="relative z-10 -mt-20 sm:-mt-24 px-4 sm:px-6 lg:px-8">
        <div className="reveal pass max-w-5xl mx-auto flex flex-col sm:flex-row shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)]">
          <div className="flex-1 p-6 sm:p-9">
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
          </div>
          <div className="relative self-stretch">
            <Perforation className="h-full sm:w-0" />
            <span className="pass-notch hidden sm:block -top-[14px] -left-[15px]" />
            <span className="pass-notch hidden sm:block -bottom-[14px] -left-[15px]" />
            <span className="pass-notch sm:hidden -left-[14px] -top-[15px]" />
            <span className="pass-notch sm:hidden -right-[14px] -top-[15px]" />
          </div>
          <div className="relative sm:w-[50%] p-6 sm:p-9 flex flex-col justify-end overflow-hidden">
            <Image
              src="/images/euroxpro-mark.png"
              alt=""
              width={480}
              height={427}
              className="absolute -right-6 -top-4 w-36 h-auto rotate-[14deg] opacity-[0.13] mix-blend-multiply grayscale"
            />
            <Countdown tone="ink" start={siteConfig.startDate.toISOString()} end={siteConfig.endDate.toISOString()} labels={countdown} />
          </div>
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

      {/* ── 5. NEWS: a plain dated list ── */}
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
