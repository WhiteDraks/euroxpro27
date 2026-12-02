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
  className?: string;
};

export function PageHero({ title, intro, image, imageAlt, children, className }: PageHeroProps) {
  return (
    <section className={cn("text-[#FBFAF4]", className)}>
      <div className="relative overflow-hidden bg-black text-[#FBFAF4]">
        <div
          aria-hidden="true"
          className="glow pointer-events-none absolute -top-1/2 -left-[10%] h-[200%] w-[90%] max-w-none rounded-full bg-[radial-gradient(closest-side,#8E1212_0%,#720000_40%,rgba(114,0,0,0.3)_65%,transparent_100%)]"
        />
        <div aria-hidden="true" className="drift-b pointer-events-none absolute right-[-10%] top-[-20%] h-[460px] w-[460px] rounded-full bg-[radial-gradient(closest-side,rgba(232,147,140,0.28),transparent)] blur-2xl" />
        {/* Tulip X from the brand kit, as a quiet watermark. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <Image
            src="/images/euroxpro-mark.png"
            alt=""
            width={480}
            height={427}
            data-spin
            className="absolute right-[-40px] bottom-[-30px] w-[170px] sm:w-[300px] lg:w-[380px] h-auto opacity-[0.12] select-none"
          />
          <div className="grain-layer" />
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-[6.5rem] sm:pt-[8.5rem] lg:pt-36 pb-12 sm:pb-16">
          <h1 className="rise title-gradient text-[2.55rem] min-[420px]:text-[2.9rem] leading-[0.95] sm:text-7xl [overflow-wrap:anywhere] lg:text-[6.5rem] lg:leading-[0.95] tracking-[-0.02em] max-w-4xl">{title}</h1>
          {intro && <p className="rise rise-2 mt-4 sm:mt-5 text-lg sm:text-xl text-[#F7E5D0]/85 max-w-2xl">{intro}</p>}
        </div>
      </div>
      {children && <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 pb-2">{children}</div>}
      {image && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-8 sm:pt-10 pb-12 sm:pb-16">
          <div data-parallax-img className="relative aspect-[4/3] sm:aspect-[21/9] overflow-hidden rounded-[28px] bg-[#161414] border border-white/10 tilt-in">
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
