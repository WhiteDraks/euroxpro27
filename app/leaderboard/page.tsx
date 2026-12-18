import type { Metadata } from "next";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { PageHero } from "@/components/ui/PageHero";

export const metadata: Metadata = {
  title: "Leaderboard",
  description: "The EUROXPRO'27 leaderboard is coming soon.",
  alternates: { canonical: "/leaderboard" },
};

// Placeholder rows behind the "coming soon" card: a hint of what the
// board will look like, with no names or figures.
const ghostRows = [92, 78, 66, 54, 41];

export default function LeaderboardPage() {
  return (
    <div>
      <PageHero
        eyebrow="Leaderboard"
        title="Leaderboard"
        intro="Who leads the congress. Opening soon."
      />

      <section className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-10 sm:py-16">
        <div className="reveal relative overflow-hidden rounded-[6px] paper border-2 border-[#0C0C0C] p-6 sm:p-10">
          <ol aria-hidden="true" className="space-y-3 sm:space-y-4 opacity-[0.16] blur-[1.5px] select-none">
            {ghostRows.map((w, i) => (
              <li key={i} className="grid grid-cols-[2rem_minmax(0,1fr)] sm:grid-cols-[3rem_minmax(0,1fr)] items-center gap-3">
                <span className="font-serif-title text-2xl sm:text-3xl text-[#720000] leading-none">{i + 1}</span>
                <span className="h-9 sm:h-11 rounded-full bg-[#720000]" style={{ width: `${w}%` }} />
              </li>
            ))}
          </ol>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
            <span className="sticker px-4 py-1.5 text-sm font-semibold">
              <Trophy size={16} aria-hidden="true" />
              Leaderboard
            </span>
            <h2 className="mt-5 text-4xl sm:text-6xl text-[#0C0C0C]">Coming soon</h2>
            <p className="mt-3 max-w-md text-base sm:text-lg text-[#0C0C0C]/75">
              The leaderboard opens closer to the congress. Follow the news to hear first.
            </p>
            <Link
              href="/announcements"
              className="mt-6 inline-flex items-center rounded-full bg-[#720000] text-[#FBFAF4] font-semibold px-6 h-12 hover:bg-[#8a0f0f] transition-colors"
            >
              See the news
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
