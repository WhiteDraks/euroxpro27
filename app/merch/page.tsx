import type { Metadata } from "next";
import { MerchStore } from "@/components/merch/MerchStore";
import { products, productCategories } from "@/lib/products";
import { merchOrderEndpoint } from "@/lib/merch";

export const metadata: Metadata = {
  title: "Merch Store — Official Capsule Collection",
  description: "Preview the EUROXPRO'27 merch, pick sizes and colours, and pre-order. No payment now.",
  alternates: { canonical: "/merch" },
};

export default function MerchPage() {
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
