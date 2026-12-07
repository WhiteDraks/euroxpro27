import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PenUnderline } from "@/components/brand/Marks";
import { cn } from "@/lib/utils";
import { content } from "@/lib/content";
import { PageHero } from "@/components/ui/PageHero";
import { LokumHero } from "@/components/brand/LokumHero";
import { MemberContacts } from "@/components/team/MemberContacts";
import { DelightCode } from "@/components/team/DelightCode";

export const metadata: Metadata = {
  title: "Organizing Committee — The Team",
  description: "Meet the EUROXPRO'27 Organizing Committee preparing the AIESEC in Europe congress in Antalya, Türkiye.",
  alternates: { canonical: "/team" },
};

// First and last name, so "Berfin Türkü Dağlı" becomes "BD".
function initials(name: string) {
  const parts = name.split(/\s+/).filter(Boolean);
  const picked = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts;
  return picked.map((part) => part[0].toLocaleUpperCase("tr")).join("");
}

export default function TeamPage() {
  const { hero, notice, comingSoonLabel, members, contactTitle, contactText, contactButton } = content.team;
  const hasPlaceholders = members.some((m) => !m.name.trim());

  return (
    <div>
      <PageHero eyebrow={hero.eyebrow} title={hero.title} intro={hero.intro} decor={<LokumHero />}
        titleArt={
          <Image
            src="/images/cc-delight-logo.webp"
            alt=""
            width={1412}
            height={798}
            preload
            // Served as-is: the file is already a small, sized webp, and this
            // keeps it off Vercel's image optimizer (its quota/errors broke it).
            unoptimized
            className="cc-logo block w-[min(86vw,360px)] sm:w-[440px] lg:w-[560px] h-auto"
          />
        }
      />

      <section className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-12 sm:py-20">
        {hasPlaceholders && notice && <p className="mb-8 px-1 text-base text-[#BCAF9F]">{notice}</p>}

        {/* Credits, like the end of a film: role on the left, name large on the right. */}
        <ul className="border-t border-[#F7E5D0]/25">
          {members.map((member, i) => {
            const name = member.name.trim();
            const lead = i === 0;
            return (
              <li
                key={i}
                className="reveal border-b border-[#F7E5D0]/25 grid grid-cols-[auto_minmax(0,1fr)] md:grid-cols-[200px_auto_minmax(0,1fr)_auto] items-center gap-x-4 sm:gap-x-6 gap-y-2 py-5 sm:py-6"
              >
                <p className={cn("col-span-2 md:col-span-1 text-sm font-semibold", lead ? "text-[#E8938C]" : "text-[#BCAF9F]")}>{member.role}</p>
                <div
                  className={cn(
                    "relative flex-shrink-0 overflow-hidden rounded-full grid place-items-center bg-[#720000]",
                    lead ? "w-16 h-16 sm:w-20 sm:h-20" : "w-11 h-11 sm:w-12 sm:h-12"
                  )}
                >
                  {member.image ? (
                    <Image src={member.image} alt={name || member.role} fill quality={60} sizes="80px" className="object-cover object-top" />
                  ) : (
                    <span className={cn("font-serif-title text-[#F7E5D0]", lead ? "text-2xl" : "text-base")}>{name ? initials(name) : member.department.charAt(0)}</span>
                  )}
                </div>
                <h2 className={cn("leading-[1.05] [overflow-wrap:anywhere]", lead ? "text-4xl sm:text-6xl" : "text-2xl sm:text-4xl")}>
                  {name || <span className="text-[#8D8378]">{comingSoonLabel}</span>}
                  {member.bio && <span className="block mt-1 font-sans text-sm text-[#BCAF9F] tracking-normal">{member.bio}</span>}
                </h2>
                <div className="col-span-2 md:col-span-1 md:justify-self-end [&_ul]:mt-0">
                  <MemberContacts member={member} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <DelightCode />

      <section className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-12 sm:py-16">
        <p className="reveal font-serif-title text-2xl sm:text-3xl leading-snug max-w-2xl">
          {contactTitle}{" "}
          <Link href="/contact" className="pen-hover relative inline-block text-[#E8938C]">
            {contactButton}
            <PenUnderline className="absolute left-0 -bottom-1 w-full h-3 text-[#E8938C]" />
          </Link>
          <span className="block mt-2 font-sans text-base text-[#BCAF9F] tracking-normal">{contactText}</span>
        </p>
      </section>
    </div>
  );
}
