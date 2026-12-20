"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { RichText } from "@/components/ui/RichText";
import type { SiteContent } from "@/lib/content";
import { ExternalLink, Check, Plus } from "lucide-react";
import { PlaceCard, type Place } from "./PlaceCard";

type TabId = "attractions" | "food" | "phrases" | "map" | "weather";

type AntalyaGuideProps = {
  guide: Omit<SiteContent["exploreAntalya"], "hero">;
};

export function AntalyaGuide({ guide }: AntalyaGuideProps) {
  const [activeTab, setActiveTab] = useState<TabId>("attractions");
  const { tabs, attractions, food, phrases, map, weather } = guide;
  const locations = map.locations;
  const [open, setOpen] = useState<{ place: Place; origin: HTMLElement | null } | null>(null);
  const [closing, setClosing] = useState(false);
  const close = useCallback(() => setClosing(true), []);
  const closed = useCallback(() => {
    const origin = open?.origin;
    setOpen(null);
    setClosing(false);
    origin?.closest("article")?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  }, [open]);

  return (
    <div className="pb-20 sm:pb-28 bg-black">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Navigation Tabs */}
        <div className="flex gap-x-6 sm:gap-x-8 mb-12 sm:mb-14 border-b border-white/15 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0" role="tablist">
          {[
            { id: "attractions" as TabId, label: tabs.attractions },
            { id: "food" as TabId, label: tabs.food },
            { id: "phrases" as TabId, label: tabs.phrases },
            { id: "map" as TabId, label: tabs.map },
            { id: "weather" as TabId, label: tabs.weather },
          ].map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              onClick={() => setActiveTab(id)}
              className={`whitespace-nowrap py-3 -mb-px text-sm border-b-2 transition-colors ${
                activeTab === id
                  ? "border-[#720000] text-[#FBFAF4] font-semibold"
                  : "border-transparent text-[#BCAF9F] hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Tab 1: Attractions with Photography */}
        {activeTab === "attractions" && (
          <div>
            <SectionHeader
              eyebrow={attractions.eyebrow}
              title={attractions.title}
              description={attractions.description}
            />
            {attractions.notice && (
              <p className="-mt-6 mb-10 text-sm text-[#BCAF9F] max-w-3xl">
                <RichText text={attractions.notice} />
              </p>
            )}
            <div data-stagger className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-10">
              {attractions.items.map((item, i) => (
                <article key={i} className="reveal flex flex-col group">
                  <button
                    type="button"
                    onClick={(e) => {
                      setClosing(false);
                      setOpen({ place: item, origin: e.currentTarget.querySelector<HTMLElement>("[data-photo]") });
                    }}
                    aria-haspopup="dialog"
                    aria-label={`${item.name}: more about this place`}
                    className="text-left rounded-[18px] outline-none focus-visible:ring-2 focus-visible:ring-[#F7E5D0] focus-visible:ring-offset-4 focus-visible:ring-offset-black cursor-pointer"
                  >
                    <div data-photo className="aspect-[4/3] relative overflow-hidden rounded-[18px] border border-white/10 bg-[#161414]">
                      <Image
                        src={item.image}
                        alt=""
                        fill
                        quality={60}
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover object-center img-zoom"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute bottom-3 right-3 w-10 h-10 rounded-full bg-[#0C0C0C]/70 text-[#FBFAF4] flex items-center justify-center transition-transform duration-300 group-hover:rotate-90 group-hover:bg-[#720000]"
                      >
                        <Plus size={20} />
                      </span>
                    </div>
                  </button>
                  <h3 className="font-serif-title text-2xl text-[#FBFAF4] mt-4 leading-snug">{item.name}</h3>
                  <p className="text-base text-[#D4C4B3] mt-1">{item.description}</p>
                  {item.tips && (
                    <p className="mt-3 text-sm text-[#BCAF9F]">
                      <span className="font-semibold">{attractions.tipLabel}</span> {item.tips}
                    </p>
                  )}
                </article>
              ))}
            </div>
            {open && (
              <PlaceCard
                place={open.place}
                origin={open.origin}
                closing={closing}
                onClose={close}
                onClosed={closed}
              />
            )}
          </div>
        )}

        {/* Tab 2: Food & Culture */}
        {activeTab === "food" && (
          <div>
            <SectionHeader
              eyebrow={food.eyebrow}
              title={food.title}
              description={food.description}
            />
            <div data-stagger className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {food.items.map((dish, i) => (
                <div key={i} className="reveal spot glass rounded-[18px] p-6">
                  <h3 className="font-serif-title text-2xl text-[#FBFAF4] mb-1">{dish.name}</h3>
                  <p className="text-base text-[#D4C4B3]">{dish.desc}</p>
                </div>
              ))}
            </div>

            <div className="mt-10 rounded-[18px] bg-[#1C1A1A] border border-white/10 p-6 sm:p-8">
              <h3 className="font-serif-title text-2xl text-[#FBFAF4] mb-4">{food.etiquetteTitle}</h3>
              <div className="grid sm:grid-cols-2 gap-x-8 gap-y-4 text-sm text-[#D4C4B3] leading-relaxed">
                {food.etiquette.map((tip, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <Check size={15} className="text-[#E8938C] mt-0.5 flex-shrink-0" />
                    <span><RichText text={tip} /></span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Useful Phrases */}
        {activeTab === "phrases" && (
          <div>
            <SectionHeader
              eyebrow={phrases.eyebrow}
              title={phrases.title}
              description={phrases.description}
            />
            <div className="grid sm:grid-cols-2 gap-x-10">
              {phrases.items.map((phrase, i) => (
                <div key={i} className="border-t border-white/15 py-4">
                  <div className="flex flex-wrap justify-between items-baseline gap-x-4 mb-1">
                    <span className="font-serif-title text-2xl text-[#E8938C]">{phrase.tr}</span>
                    <span className="text-sm font-semibold text-[#FBFAF4]">{phrase.en}</span>
                  </div>
                  <span className="text-sm text-[#8D8378]">{phrase.pronunciation}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 4: Map & Locations */}
        {activeTab === "map" && (
          <div>
            <SectionHeader
              eyebrow={map.eyebrow}
              title={map.title}
              description={map.description}
            />
            <div className="grid lg:grid-cols-3 gap-x-8 gap-y-8 mb-12">
              {locations.map((loc, i) => (
                <div key={loc.id || i} className="border-t border-white/25 pt-5">
                  <p className="text-xs text-[#E8938C] mb-1">
                    {loc.placeholder ? "Address to be confirmed" : loc.category}
                  </p>
                  <h3 className="font-serif-title text-xl text-[#FBFAF4] mb-1">{loc.name}</h3>
                  <p className="text-base text-[#D4C4B3] mb-3">{loc.description}</p>
                  <a
                    href={loc.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[#E8938C] font-semibold hover:underline"
                  >
                    Open in Google Maps <ExternalLink size={12} />
                  </a>
                </div>
              ))}
            </div>

            <p className="rounded-[18px] bg-[#1C1A1A] border border-white/10 px-6 py-5 text-base text-[#D4C4B3]">{map.routingText}</p>
          </div>
        )}

        {/* Tab 5: Seasonal Weather */}
        {activeTab === "weather" && (
          <div>
            <SectionHeader
              eyebrow={weather.eyebrow}
              title={weather.title}
              description={weather.description}
            />
            {weather.notice && (
              <p className="-mt-6 mb-10 text-sm text-[#BCAF9F] max-w-3xl">
                <RichText text={weather.notice} />
              </p>
            )}

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {weather.items.map((w, i) => (
                <div key={i} className="glass rounded-[18px] p-6">
                  <h4 className="font-serif-title text-xl text-[#FBFAF4]">{w.season}</h4>
                  <p className="font-serif-title text-3xl text-[#E8938C] mt-2 mb-3">{w.temp}</p>
                  <p className="text-sm text-[#D4C4B3] leading-relaxed">{w.notes}</p>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
