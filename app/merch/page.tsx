import type { Metadata } from "next";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { MerchStore } from "@/components/merch/MerchStore";
import { MerchMockup } from "@/components/merch/MerchMockup";
import { PageHero } from "@/components/ui/PageHero";
import { products, productCategories } from "@/lib/products";
import { merchOrderEndpoint, MERCH_STORE_OPEN } from "@/lib/merch";

export const metadata: Metadata = MERCH_STORE_OPEN
  ? {
      title: "Merch Store — Official Capsule Collection",
      description: "Preview the EUROXPRO'27 merch, pick sizes and colours, and pre-order. No payment now.",
      alternates: { canonical: "/merch" },
    }
  : {
      title: "Merch Store",
      description: "The EUROXPRO'27 merch store is coming soon.",
      alternates: { canonical: "/merch" },
    };

// Blurred silhouettes behind the "coming soon" card: a hint of the
// collection, with no prices or names.
const ghosts = [
  { kind: "hoodie", color: "#720000" },
  { kind: "tee", color: "#0C0C0C" },
  { kind: "tote", color: "#F2DCC2" },
] as const;

export default function MerchPage() {
  if (!MERCH_STORE_OPEN) return <MerchComingSoon />;
  return (
    <div>
      <MerchStore
        products={products}
        categories={productCategories}
        orderEndpoint={merchOrderEndpoint}
      />
    </div>
  );
}

function MerchComingSoon() {
  return (
    <div>
      <PageHero
        eyebrow="Merch"
        title="Merch Store"
        intro="The official EUROXPRO'27 collection. Opening soon."
      />

      <section className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-10 sm:py-16">
        <div className="reveal relative overflow-hidden rounded-[6px] paper border-2 border-[#0C0C0C] p-6 sm:p-10 min-h-[340px] sm:min-h-[420px]">
          <ul aria-hidden="true" className="grid grid-cols-3 gap-3 sm:gap-8 opacity-[0.16] blur-[2px] select-none">
            {ghosts.map((g) => (
              <li key={g.kind} className="rounded-[18px] bg-[#FBFAF4] border-2 border-[#0C0C0C] p-2 sm:p-4">
                <MerchMockup kind={g.kind} color={g.color} label="" className="w-full h-auto" />
              </li>
            ))}
          </ul>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
            <span className="sticker px-4 py-1.5 text-sm font-semibold">
              <ShoppingBag size={16} aria-hidden="true" />
              Merch
            </span>
            <h2 className="mt-5 text-4xl sm:text-6xl text-[#0C0C0C]">Coming soon</h2>
            <p className="mt-3 max-w-md text-base sm:text-lg text-[#0C0C0C]/75">
              The merch store opens closer to the congress. Follow the news to hear first.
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
