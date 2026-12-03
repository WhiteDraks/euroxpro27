import type { Metadata } from "next";
import Link from "next/link";
import {
  BedDouble, CloudSun, ExternalLink, Plane, ShieldPlus, Smartphone, Ticket, Wallet,
  type LucideIcon,
} from "lucide-react";
import { PageHero } from "@/components/ui/PageHero";
import { DelegateChecklist } from "@/components/delegate/DelegateChecklist";
import { TravelMap } from "@/components/delegate/TravelMap";

export const metadata: Metadata = {
  title: "Delegate Travel Guide",
  description: "Everything EUROXPRO'27 delegates need before travelling to Antalya: visa, airport, hotel, weather, money, phone, health and a packing list.",
  alternates: { canonical: "/delegate-guide" },
};

// ============================================================
// The travel guide, kept to the essentials: one card per topic,
// three short lines each. Longer answers live on /faq.
// ============================================================

type Topic = {
  id: string;
  icon: LucideIcon;
  title: string;
  points: string[];
  link?: { href: string; label: string; external?: boolean };
};

const topics: Topic[] = [
  {
    id: "registration-info",
    icon: Ticket,
    title: "Who can come",
    points: [
      "AIESEC leaders from across Europe.",
      "You apply through your national team (MC).",
      "Fees and places will be announced soon.",
    ],
  },
  {
    id: "travel-visa",
    icon: Plane,
    title: "Passport and visa",
    points: [
      "Your passport must be valid for 6 more months.",
      "Some countries need an e-Visa. It takes a few minutes online.",
      "Need a visa letter? Write to us 10 days before.",
    ],
    link: { href: "https://www.evisa.gov.tr/en/", label: "Official e-Visa site", external: true },
  },
  {
    id: "airports-transit",
    icon: Plane,
    title: "Airport",
    points: [
      "Fly to Antalya Airport (AYT).",
      "We meet you at arrivals on 31 March.",
      "Shuttles take you to the hotel.",
    ],
    link: { href: "#map", label: "See it on the map" },
  },
  {
    id: "accommodation",
    icon: BedDouble,
    title: "Hotel",
    points: [
      "Still being confirmed.",
      "We will email the details to every delegate.",
      "Check-in 14:00, check-out 12:00.",
    ],
    link: { href: "#map", label: "Hotel areas on the map" },
  },
  {
    id: "weather-seasons",
    icon: CloudSun,
    title: "Weather",
    points: [
      "Sunny, about 18–23°C.",
      "Bring a light jacket for the evening.",
      "Don't forget sunglasses and sunscreen.",
    ],
  },
  {
    id: "money-banking",
    icon: Wallet,
    title: "Money",
    points: [
      "Turkish Lira (₺).",
      "Cards work almost everywhere.",
      "Always choose “pay in TRY”.",
    ],
  },
  {
    id: "connectivity",
    icon: Smartphone,
    title: "Phone and plugs",
    points: [
      "Get an eSIM before you fly. EU roaming doesn't apply.",
      "European two-pin plugs, 220V.",
      "Bring a power bank.",
    ],
  },
  {
    id: "health-safety",
    icon: ShieldPlus,
    title: "Health and safety",
    points: [
      "Emergency number: 112.",
      "Pharmacies have a red “E” sign.",
      "Tell us about allergies when you register.",
    ],
  },
];

export default function DelegateGuidePage() {
  return (
    <div>
      <PageHero eyebrow="Before you travel" title="Travel guide" intro="Everything you need before you fly." />

      {/* A plain reference list: topic on the left, the three things to know on the right. */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20">
        <ul className="border-b border-[#F7E5D0]/20">
          {topics.map(({ id, title, points, link }) => (
            <li key={id} id={id} className="reveal scroll-mt-24 border-t border-[#F7E5D0]/20 py-7 sm:py-9 grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-x-10 gap-y-3">
              <h2 className="text-3xl sm:text-4xl">{title}</h2>
              <div>
                <ul className="space-y-2 text-[16px] sm:text-[17px] text-[#E4D6C6]">
                  {points.map((p) => (
                    <li key={p} className="flex gap-3">
                      <span className="text-[#E8938C] flex-shrink-0" aria-hidden="true">–</span>
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
                {link && (
                  <a
                    href={link.href}
                    target={link.external ? "_blank" : undefined}
                    rel={link.external ? "noopener noreferrer" : undefined}
                    className="mt-4 inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#F7E5D0] underline decoration-[#E8938C] decoration-2 underline-offset-4 hover:text-white"
                  >
                    {link.label} {link.external && <ExternalLink size={14} aria-hidden="true" />}
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section id="map" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-20 scroll-mt-24">
        <h2 className="reveal text-4xl sm:text-5xl">Map</h2>
        <p className="reveal mt-2 text-lg text-[#BCAF9F]">Airport, tram, where to stay and what to see. Tap a pin.</p>
        <div className="mt-8">
          <TravelMap />
        </div>
      </section>

      <section id="checklist" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-20 scroll-mt-24">
        <h2 className="reveal text-4xl sm:text-5xl">Packing list</h2>
        <p className="reveal mt-2 text-lg text-[#BCAF9F]">Tick things off as you pack.</p>
        <div className="mt-8">
          <DelegateChecklist />
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 sm:pb-28">
        <p className="reveal font-serif-title text-3xl sm:text-4xl leading-snug max-w-2xl">
          Still unsure?{" "}
          <Link href="/faq" className="underline decoration-[#E8938C] decoration-[3px] underline-offset-[6px] hover:text-[#E8938C]">Read the questions</Link>{" "}
          or{" "}
          <Link href="/contact" className="underline decoration-[#E8938C] decoration-[3px] underline-offset-[6px] hover:text-[#E8938C]">write to us</Link>.
        </p>
      </section>
    </div>
  );
}
