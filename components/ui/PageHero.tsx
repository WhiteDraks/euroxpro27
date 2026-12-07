import Image from "next/image";
import { cn } from "@/lib/utils";

// ============================================================
// Opening of every inner page: a big title and one short line.
// `eyebrow` is still accepted (pages and /admin pass it) but not
// shown, to keep the top of each page as simple as possible.
// ============================================================

type PageHeroProps = {
  eyebrow?: string;
  title: string;
  intro?: string;
  image?: string;
  imageAlt?: string;
  children?: React.ReactNode;
  /** Replaces the tulip X stamp with page-specific background art. */
  decor?: React.ReactNode;
  /** Shown in place of the title text (e.g. a team logo); the title stays for screen readers. */
  titleArt?: React.ReactNode;
  className?: string;
};

export function PageHero({ title, intro, image, imageAlt, children, decor, titleArt, className }: PageHeroProps) {
  return (
    <section className={cn("text-[#FBFAF4]", className)}>
      {/* Crumpled bordeaux paper from the brand kit, with the tulip X
          stamped in the corner. */}
      <div className="relative overflow-hidden riso-red bg-[#720000] text-[#FBFAF4] border-b-2 border-[#0C0C0C]">
        {decor ?? (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <Image
              src="/images/euroxpro-mark.png"
              alt=""
              width={480}
              height={427}
              data-spin
              className="absolute right-[-36px] bottom-[-44px] w-[180px] sm:w-[300px] lg:w-[400px] h-auto opacity-[0.16] mix-blend-luminosity select-none"
            />
          </div>
        )}
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-[6rem] sm:pt-[8rem] lg:pt-36 pb-10 sm:pb-14">
          <h1 className="rise text-[2.7rem] min-[420px]:text-[3.1rem] leading-[0.92] sm:text-7xl lg:text-[7rem] lg:leading-[0.9] tracking-[-0.025em] max-w-5xl text-[#FBFAF4] [overflow-wrap:anywhere]">
            {titleArt ? (
              <>
                <span className="sr-only">{title}</span>
                {titleArt}
              </>
            ) : (
              title
            )}
          </h1>
          {intro && <p className="rise rise-2 mt-5 sm:mt-6 text-lg sm:text-xl text-[#F7E5D0]/90 max-w-xl leading-relaxed">{intro}</p>}
        </div>
      </div>
      {children && <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 pb-2">{children}</div>}
      {image && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-8 sm:pt-10 pb-12 sm:pb-16">
          <div data-parallax-img className="relative aspect-[4/3] sm:aspect-[21/9] overflow-hidden rounded-[18px] bg-[#161414] tilt-in">
            <Image
              src={image}
              alt={imageAlt ?? ""}
              fill
              preload
              quality={60}
              sizes="(max-width: 1280px) 100vw, 1280px"
              className="object-cover object-center"
            />
          </div>
        </div>
      )}
    </section>
  );
}
