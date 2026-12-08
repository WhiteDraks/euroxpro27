"use client";

import { useSyncExternalStore } from "react";
import type { SiteContent } from "@/lib/content";

// ============================================================
// Live countdown to the congress opening, shown in the home hero.
// The server renders dashes; the numbers appear once the page is
// interactive, so the static HTML never shows a stale time.
// ============================================================

type Labels = SiteContent["home"]["countdown"];

function subscribe(onTick: () => void) {
  const id = window.setInterval(onTick, 1000);
  return () => window.clearInterval(id);
}

const nowInSeconds = () => Math.floor(Date.now() / 1000);
const noTimeOnServer = () => null;

export function Countdown({ start, end, labels, tone = "light" }: { start: string; end: string; labels: Labels; tone?: "light" | "ink" }) {
  const ink = tone === "ink";
  const now = useSyncExternalStore(subscribe, nowInSeconds, noTimeOnServer);
  const startAt = Math.floor(new Date(start).getTime() / 1000);
  const endAt = Math.floor(new Date(end).getTime() / 1000);

  if (now !== null && now >= startAt) {
    return (
      <p className={`font-serif-title text-2xl sm:text-3xl ${ink ? "text-[#0C0C0C]" : "text-[#FBFAF4]"}`}>
        {now < endAt ? labels.liveText : labels.endedText}
      </p>
    );
  }

  const left = now === null ? null : startAt - now;
  const units = [
    { label: labels.daysLabel, value: left === null ? null : Math.floor(left / 86400) },
    { label: labels.hoursLabel, value: left === null ? null : Math.floor((left % 86400) / 3600) },
    { label: labels.minutesLabel, value: left === null ? null : Math.floor((left % 3600) / 60) },
    { label: labels.secondsLabel, value: left === null ? null : left % 60 },
  ];

  return (
    <div role="timer" aria-label={labels.label} className="w-full">
      <p className={ink ? "text-sm text-[#0C0C0C]/60 mb-2" : "text-sm text-[#F7E5D0]/65 mb-2"}>{labels.label}</p>
      {/* One row on every width: the timer is a size container and the
          digits scale with its width (cqi), so nothing wraps or gets cut. */}
      <div className={`@container grid grid-cols-[1.5fr_1fr_1fr_1fr] items-end divide-x ${ink ? "divide-[#0C0C0C]/20" : "divide-[#F7E5D0]/20"}`}>
        {units.map(({ label, value }, i) => {
          const shown = value === null ? "--" : i === 0 ? String(value) : String(value).padStart(2, "0");
          return (
            <div key={i} className={`min-w-0 flex flex-col px-[2.5cqi] first:pl-0 last:pr-0 ${ink ? "text-[#0C0C0C]" : "text-[#FBFAF4]"}`}>
              <span
                key={shown}
                className={`tick font-serif-title leading-none tabular-nums whitespace-nowrap ${i === 0 ? "text-[clamp(2rem,15cqi,3.75rem)]" : "text-[clamp(1.25rem,9cqi,1.875rem)]"}`}
              >
                {shown}
              </span>
              <span className={`mt-1 truncate text-[clamp(10px,3.6cqi,0.875rem)] ${ink ? "text-[#0C0C0C]/55" : "text-[#F7E5D0]/60"}`}>{label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
