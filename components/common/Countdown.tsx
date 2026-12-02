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

export function Countdown({ start, end, labels }: { start: string; end: string; labels: Labels }) {
  const now = useSyncExternalStore(subscribe, nowInSeconds, noTimeOnServer);
  const startAt = Math.floor(new Date(start).getTime() / 1000);
  const endAt = Math.floor(new Date(end).getTime() / 1000);

  if (now !== null && now >= startAt) {
    return (
      <p className="font-serif-title text-2xl sm:text-3xl text-[#FBFAF4]">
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
      <p className="text-sm text-[#F7E5D0]/65 mb-2">{labels.label}</p>
      <div className="flex items-end divide-x divide-[#F7E5D0]/20">
        {units.map(({ label, value }, i) => {
          const shown = value === null ? "--" : i === 0 ? String(value) : String(value).padStart(2, "0");
          return (
            <div key={i} className="flex items-baseline gap-1.5 px-2.5 sm:px-5 first:pl-0 text-[#FBFAF4]">
              <span key={shown} className={`tick font-serif-title leading-none tabular-nums ${i === 0 ? "text-[2.6rem] sm:text-6xl" : "text-2xl sm:text-4xl"}`}>
                {shown}
              </span>
              <span className="text-[11px] sm:text-sm text-[#F7E5D0]/60">{label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
