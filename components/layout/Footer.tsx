import Link from "next/link";
import Image from "next/image";
import { siteConfig } from "@/lib/config";
import { isSchedulePublished } from "@/lib/schedule";
import { MERCH_STORE_OPEN } from "@/lib/merch";

const footerLinks = [
  {
    title: "Congress",
    links: [
      { href: "/congress", label: "The Congress" },
      { href: "/congress#schedule", label: isSchedulePublished ? "Schedule" : "Agenda (coming soon)" },
      { href: "/team", label: "Organizing Team" },
      { href: "/announcements", label: "Announcements" },
      { href: "/approvals", label: "Approvals League" },
      { href: "/leaderboard", label: "Leaderboard (coming soon)" },
      { href: "/contact", label: "Contact OC" },
    ],
  },
  {
    title: "Delegates",
    links: [
      { href: "/delegate-guide", label: "Delegate Guide" },
      { href: "/delegate-guide#checklist", label: "Packing Checklist" },
      { href: "/explore-antalya", label: "Explore Antalya" },
      { href: "/faq#travel", label: "Airport, Hotel & Visa" },
      { href: "/faq", label: "FAQ" },
    ],
  },
  {
    title: "Store",
    links: [
      { href: "/merch", label: MERCH_STORE_OPEN ? "Merch Store" : "Merch Store (coming soon)" },
    ],
  },
];

const allLinks = footerLinks.flatMap((col) => col.links);

export function Footer() {
  const arrive = siteConfig.startDate.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  return (
    <footer className="site-footer bg-[#0C0C0C] text-[#F7E5D0] border-t border-[#F7E5D0]/12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-24 pb-10">
        {/* A sign-off, not a sitemap */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-10">
          <div>
            <p className="font-serif-title text-5xl sm:text-7xl leading-[0.95] text-[#FBFAF4]">
              See you on
              <br />
              {arrive}.
            </p>
            <p className="mt-6 text-[15px] text-[#BCAF9F]">
              {siteConfig.venueCity} ·{" "}
              <a href={`mailto:${siteConfig.contactEmail}`} className="text-[#F7E5D0] underline decoration-[#E8938C] decoration-2 underline-offset-4 hover:text-white">
                {siteConfig.contactEmail}
              </a>
              {siteConfig.social.instagram && (
                <>
                  {" · "}
                  <a href={siteConfig.social.instagram} target="_blank" rel="noopener noreferrer" className="text-[#F7E5D0] underline decoration-[#E8938C] decoration-2 underline-offset-4 hover:text-white">
                    Instagram
                  </a>
                </>
              )}
            </p>
          </div>
          <Link href="/" className="self-start lg:self-auto" aria-label="EUROXPRO'27 Home">
            <Image src="/images/euroxpro-logo-light.png" alt="EUROXPRO Türkiye Official Logo" width={260} height={80} className="h-16 sm:h-20 w-auto" />
          </Link>
        </div>

        <nav aria-label="Footer" className="mt-14 border-t border-[#F7E5D0]/15 pt-6">
          <ul className="flex flex-wrap gap-x-6 gap-y-3 text-[15px]">
            {allLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} prefetch={false} className="text-[#BCAF9F] hover:text-[#FBFAF4] transition-colors">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-10 flex flex-col sm:flex-row justify-between gap-2 text-xs text-[#BCAF9F]/80">
          <p>&copy; {new Date().getFullYear()} EUROXPRO&apos;27, AIESEC. All rights reserved.</p>
          <p>by CCVP IT Elif Kurnaz</p>
        </div>
      </div>
    </footer>
  );
}
