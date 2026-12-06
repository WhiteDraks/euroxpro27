import type { Product } from "./types";

// ============================================================
// EUROXPRO'27 — Merchandise Catalog
// All products are illustrative until the real collection is confirmed.
// Previews are drawn (components/merch/MerchMockup.tsx), not photos.
// Pre-orders are checked against a copy of this list in the delegate
// app (app-mobile/lib/merch.js): keep ids, prices, sizes and colour
// names the same in both. The app store sells the same list; organizers'
// on/off and price changes there reach this page via /api/merch/catalog.
// ============================================================

export const CURRENCY = "EUR";
export const CURRENCY_SYMBOL = "€";

export const products: Product[] = [
  {
    id: "hoodie-navy",
    mockup: "hoodie",
    name: "EUROXPRO'27 Congress Hoodie",
    description:
      "Warm hoodie with the EUROXPRO'27 logo.",
    price: 45,
    currency: CURRENCY,
    category: "hoodies",
    image: null,
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    colors: [
      { name: "Black", hex: "#0C0C0C" },
      { name: "Burgundy", hex: "#720000" },
    ],
    stockStatus: "coming-soon",
    isIllustrative: true,
    badge: "Limited Edition",
  },
  {
    id: "tshirt-white",
    mockup: "tee",
    name: "EUROXPRO'27 Graphic T-Shirt",
    description:
      "Soft cotton tee with the EUROXPRO'27 logo.",
    price: 25,
    currency: CURRENCY,
    category: "tshirts",
    image: null,
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    colors: [
      { name: "White", hex: "#FBFAF4" },
      { name: "Warm Ivory", hex: "#F7E5D0" },
      { name: "Black", hex: "#0C0C0C" },
    ],
    stockStatus: "coming-soon",
    isIllustrative: true,
  },
  {
    id: "tote-bag",
    mockup: "tote",
    name: "Congress Canvas Tote Bag",
    description:
      "Strong canvas bag for your laptop and notes.",
    price: 18,
    currency: CURRENCY,
    category: "tote-bags",
    image: null,
    colors: [
      { name: "Natural Canvas", hex: "#F2DCC2" },
      { name: "Black", hex: "#1F1C1C" },
    ],
    stockStatus: "coming-soon",
    isIllustrative: true,
  },
  {
    id: "notebook",
    mockup: "notebook",
    name: "EUROXPRO'27 Delegate Hardcover Journal",
    description:
      "A5 notebook for congress notes.",
    price: 15,
    currency: CURRENCY,
    category: "notebooks",
    image: null,
    colors: [
      { name: "Black", hex: "#0C0C0C" },
      { name: "Burgundy", hex: "#720000" },
    ],
    stockStatus: "coming-soon",
    isIllustrative: true,
  },
  {
    id: "pin-set",
    mockup: "pins",
    name: "Antalya Enamel Pin Set",
    description:
      "Three pins with Antalya designs.",
    price: 12,
    currency: CURRENCY,
    category: "pins",
    image: null,
    stockStatus: "coming-soon",
    isIllustrative: true,
    badge: "Collector's Item",
  },
  {
    id: "sticker-pack",
    mockup: "stickers",
    name: "EUROXPRO'27 Holographic Sticker Pack",
    description:
      "Six stickers with Antalya designs.",
    price: 6,
    currency: CURRENCY,
    category: "stickers",
    image: null,
    stockStatus: "coming-soon",
    isIllustrative: true,
  },
  {
    id: "keychain",
    mockup: "keychain",
    name: "Antalya Metal Silhouette Keychain",
    description:
      "Metal keychain shaped like an old Antalya city gate.",
    price: 8,
    currency: CURRENCY,
    category: "accessories",
    image: null,
    stockStatus: "coming-soon",
    isIllustrative: true,
  },
  {
    id: "cap-navy",
    mockup: "cap",
    name: "EUROXPRO'27 Structured Twill Cap",
    description:
      "Cotton cap with the EUROXPRO'27 logo.",
    price: 22,
    currency: CURRENCY,
    category: "accessories",
    image: null,
    colors: [
      { name: "Black", hex: "#0C0C0C" },
      { name: "Burgundy", hex: "#720000" },
    ],
    sizes: ["ONE SIZE"],
    stockStatus: "coming-soon",
    isIllustrative: true,
    badge: "New",
  },
];

export const productCategories: Array<{
  id: string;
  label: string;
}> = [
  { id: "all", label: "All Products" },
  { id: "hoodies", label: "Hoodies" },
  { id: "tshirts", label: "T-Shirts" },
  { id: "tote-bags", label: "Tote Bags" },
  { id: "notebooks", label: "Notebooks" },
  { id: "pins", label: "Pins" },
  { id: "stickers", label: "Stickers" },
  { id: "accessories", label: "Accessories" },
];
