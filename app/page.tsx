import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { siteConfig } from "@/lib/config";
import { content } from "@/lib/content";
import { announcements } from "@/lib/announcements";
import { formatDate, cn } from "@/lib/utils";
import { Countdown } from "@/components/common/Countdown";
import { EventStructuredData } from "@/components/common/EventStructuredData";

export const metadata: Metadata = {
  title: {
    absolute: `${siteConfig.name} — Antalya, Türkiye | 31 March – 4 April 2027`,
  },
  description: siteConfig.shortDescription,
  alternates: { canonical: "/" },
};

const tickerWords = ["Antalya", "Kaleiçi", "Akdeniz", "Türkiye", "Konyaaltı", "Toroslar"];

// Short dates for the sticker on the hero photo: 31.03 — 04.04
const pad = (n: number) => String(n).padStart(2, "0");
const shortDate = (d: Date) => `${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}`;

export default function HomePage() {
  const { hero, countdown, tiles, city, news } = content.home;
  const latest = announcements.slice(0, 3);
  const [lead, ...rest] = city.items;

  return (
    <div className="pt-14 lg:pt-16 bg-black text-[#FBFAF4]">
      <EventStructuredData />

      {/* ── 1. HERO: a poster. Big words on the left, an arched photo on the right. ── */}
      <section className="relative overflow-hidden">
        <div aria-hidden="true" className="grain-layer" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-16 lg:pt-20 pb-16 sm:pb-24 grid lg:grid-cols-12 gap-x-10 gap-y-12 items-end">
          <div className="lg:col-span-7 min-w-0">
            <p className="rise text-[15px] sm:text-base text-[#F7E5D0]/75">
              AIESEC in Europe <span className="mx-1.5 text-[#E8938C]">/</span> {siteConfig.venueCity}
            </p>
            <h1 className="rise rise-2 mt-5 text-[clamp(3.6rem,15vw,9.75rem)] leading-[0.86] tracking-[-0.025em]">
              {hero.title}
            </h1>
            <p className="rise rise-3 mt-7 text-lg sm:text-xl text-[#F7E5D0]/85 max-w-md leading-relaxed">{hero.text}</p>

            <div className="rise rise-4 mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
              <Link
                href="/congress"
                className="nudge inline-flex items-center gap-2.5 rounded-full bg-[#F7E5D0] text-[#0C0C0C] font-semibold text-[17px] pl-7 pr-6 h-[54px] border-2 border-[#F7E5D0] hover:bg-[#FBFAF4] transition-colors"
              >
                {hero.button} <ArrowRight size={19} aria-hidden="true" />
              </Link>
              <Link href="/delegate-guide" className="nudge inline-flex items-center gap-2 font-semibold text-[17px] text-[#FBFAF4]">
                <span className="draw">{tiles.items.find((t) => t.link === "/delegate-guide")?.title ?? "Travel guide"}</span>
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </div>

            <div className="rise rise-5 mt-12 sm:mt-14 border-t border-[#F7E5D0]/20 pt-6">
              <Countdown start={siteConfig.startDate.toISOString()} end={siteConfig.endDate.toISOString()} labels={countdown} />
            </div>
          </div>

          <div className="lg:col-span-5 relative">
            <div data-parallax-img className="tilt-in arch relative aspect-[4/5] w-full max-w-[460px] mx-auto lg:mr-0 bg-[#1C1A1A] border-2 border-[#F7E5D0]/90">
              <Image src={hero.image} alt={hero.imageAlt} fill preload quality={65} sizes="(max-width: 1024px) 90vw, 460px" className="object-cover object-center" />
            </div>
            {/* Brand-kit stickers on the photo */}
            <div className="sticker absolute -left-1 sm:left-2 lg:-left-8 bottom-10 -rotate-[6deg] px-5 py-2.5 font-serif-title text-xl sm:text-2xl">
              {shortDate(siteConfig.startDate)} — {shortDate(siteConfig.endDate)}
            </div>
            <div className="absolute right-2 lg:-right-3 top-6 rotate-[8deg] w-[84px] sm:w-[104px] aspect-square rounded-[26px] bg-[#0C0C0C] border-2 border-[#F7E5D0] grid place-items-center shadow-[4px_4px_0_#720000]">
              <Image src="/images/euroxpro-mark.png" alt="" width={480} height={427} className="w-[70%] h-auto" />
            </div>
          </div>
        </div>
        {hero.themeNote && (
          <p className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 pb-8 text-xs text-[#BCAF9F]">{hero.themeNote}</p>
        )}
      </section>

      {/* ── Ticker: a tilted bordeaux band, like tape on a poster ── */}
      <div className="relative overflow-hidden py-6" aria-hidden="true">
        <div className="-rotate-[1.5deg] -mx-4 bg-[#720000] border-y-2 border-[#0C0C0C] py-3.5">
          <div className="marquee-track">
            {[0, 1].map((copy) => (
              <div key={copy} className="flex shrink-0 items-center">
                {[...tickerWords, ...tickerWords].map((word, i) => (
                  <span key={i} className="flex items-center font-serif-title text-3xl sm:text-5xl whitespace-nowrap text-[#F7E5D0]">
                    {word}
                    <Image src="/images/euroxpro-mark.png" alt="" width={48} height={43} className="mx-6 sm:mx-9 w-7 sm:w-10 h-auto" />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── 2. WHAT DO YOU NEED? An index on cream paper, not a grid of icon cards. ── */}
      <section className="paper bg-[#F7E5D0] mt-10 sm:mt-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 grid lg:grid-cols-12 gap-x-10 gap-y-8">
          <div className="lg:col-span-4">
            <h2 className="reveal text-[#0C0C0C] text-5xl sm:text-6xl lg:sticky lg:top-28">{tiles.title}</h2>
          </div>
          <ul data-stagger className="lg:col-span-8 border-b-2 border-[#0C0C0C]">
            {tiles.items.map((t) => (
              <li key={t.link} className="reveal border-t-2 border-[#0C0C0C]">
                <Link
                  href={t.link}
                  className="group relative flex items-center gap-4 sm:gap-8 py-5 sm:py-7 px-1 sm:px-3 overflow-hidden"
                >
                  <span aria-hidden="true" className="absolute inset-0 origin-left scale-x-0 bg-[#720000] transition-transform duration-500 ease-[cubic-bezier(0.2,0.7,0.2,1)] group-hover:scale-x-100" />
                  <span className="relative flex-1 min-w-0 font-serif-title text-[2rem] sm:text-5xl leading-none text-[#0C0C0C] transition-colors duration-300 group-hover:text-[#F7E5D0]">
                    {t.title}
                  </span>
                  <span className="relative hidden sm:block w-44 text-[15px] text-[#0C0C0C]/70 transition-colors duration-300 group-hover:text-[#F7E5D0]/85">
                    {t.text}
                  </span>
                  <span className="relative flex-shrink-0 w-11 h-11 sm:w-12 sm:h-12 rounded-full border-2 border-[#0C0C0C] grid place-items-center text-[#0C0C0C] transition-all duration-300 group-hover:border-[#F7E5D0] group-hover:text-[#F7E5D0] group-hover:rotate-45">
                    <ArrowUpRight size={20} aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── 3. ANTALYA: an uneven photo spread with captions underneath ── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-28">
        <div className="reveal grid lg:grid-cols-12 gap-x-10 gap-y-6 items-end">
          <h2 className="lg:col-span-7 text-[clamp(4rem,14vw,8.5rem)] leading-[0.85] tracking-[-0.025em]">{city.title}</h2>
          <div className="lg:col-span-5 lg:pb-3">
            <p className="text-lg sm:text-xl text-[#F7E5D0]/85 max-w-sm leading-relaxed">{city.text}</p>
            <Link href="/explore-antalya" className="nudge mt-5 inline-flex items-center gap-2 font-semibold text-[17px] text-[#FBFAF4]">
              <span className="draw">{city.button}</span> <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <ul className="mt-12 sm:mt-16 grid grid-cols-2 lg:grid-cols-12 gap-x-4 sm:gap-x-6 gap-y-10">
          {lead && (
            <li className="reveal col-span-2 lg:col-span-7 lg:row-span-2">
              <Link href="/explore-antalya" className="group block">
                <span data-parallax-img className="arch relative block aspect-[5/4] sm:aspect-[4/3] lg:aspect-[4/5] bg-[#1C1A1A]">
                  <Image src={lead.image} alt={lead.imageAlt} fill quality={60} sizes="(max-width: 1024px) 100vw, 60vw" className="object-cover object-center" />
                </span>
                <span className="mt-4 flex items-baseline justify-between gap-4 border-b border-[#F7E5D0]/20 pb-3">
                  <span className="font-serif-title text-2xl sm:text-3xl">{lead.title}</span>
                  <ArrowUpRight size={20} className="flex-shrink-0 text-[#E8938C] transition-transform group-hover:rotate-45" aria-hidden="true" />
                </span>
              </Link>
            </li>
          )}
          {rest.map((item, i) => (
            <li key={i} className={cn("reveal col-span-1 lg:col-span-5", i === 0 && "lg:mt-20")}>
              <Link href="/explore-antalya" className="group block">
                <span className="relative block aspect-[3/4] lg:aspect-[16/11] rounded-[18px] overflow-hidden bg-[#1C1A1A]">
                  <Image src={item.image} alt={item.imageAlt} fill quality={60} sizes="(max-width: 1024px) 50vw, 40vw" className="object-cover object-center transition-transform duration-700 group-hover:scale-[1.04]" />
                </span>
                <span className="mt-3 flex items-baseline justify-between gap-3 border-b border-[#F7E5D0]/20 pb-3">
                  <span className="font-serif-title text-lg sm:text-2xl leading-tight">{item.title}</span>
                  <ArrowUpRight size={18} className="flex-shrink-0 text-[#E8938C] transition-transform group-hover:rotate-45" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ── 4. NEWS: a plain dated list ── */}
      {latest.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-32 pb-20 sm:pb-28 grid lg:grid-cols-12 gap-x-10 gap-y-8">
          <div className="reveal lg:col-span-4">
            <h2 className="text-5xl sm:text-6xl">{news.title}</h2>
            <Link href="/announcements" className="nudge mt-5 inline-flex items-center gap-2 font-semibold text-[#E8938C] hover:text-[#FBFAF4]">
              <span className="draw">{news.linkText}</span> <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <ul className="reveal lg:col-span-8 border-t border-[#F7E5D0]/25">
            {latest.map((a) => (
              <li key={a.id} className="border-b border-[#F7E5D0]/25">
                <Link href="/announcements" className="group grid sm:grid-cols-[150px_1fr_auto] items-baseline gap-x-6 gap-y-1 py-5 sm:py-6">
                  <time dateTime={a.publishedAt} className="text-sm text-[#BCAF9F]">{formatDate(a.publishedAt)}</time>
                  <span className="font-serif-title text-xl sm:text-2xl leading-snug group-hover:text-[#E8938C] transition-colors">{a.title}</span>
                  <ArrowUpRight size={18} className="hidden sm:block text-[#F7E5D0]/50 transition-transform group-hover:rotate-45 group-hover:text-[#E8938C]" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
