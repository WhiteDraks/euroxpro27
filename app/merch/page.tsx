import type { Metadata } from "next";
import { MerchStore } from "@/components/merch/MerchStore";
import { products, productCategories } from "@/lib/products";
import { merchOrderEndpoint } from "@/lib/merch";
import { PageHero } from "@/components/ui/PageHero";

export const metadata: Metadata = {
  title: "Merch Store — Official Capsule Collection",
  description: "Preview the EUROXPRO'27 merch, pick sizes and colours, and pre-order. No payment now.",
  alternates: { canonical: "/merch" },
};

export default function MerchPage() {
  return (
    <div>
      <PageHero
        eyebrow="Pre-order preview"
        title="Merch"
        intro="Hoodies, tees and more. Pre-order now, pay at the congress."
      />

      <MerchStore
        products={products}
        categories={productCategories}
        orderEndpoint={merchOrderEndpoint}
      />
    </div>
  );
}
