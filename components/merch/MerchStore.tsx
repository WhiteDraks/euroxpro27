"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import { Check, Trash2, Send, X, Minus, Plus, Mail } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { MerchMockup } from "@/components/merch/MerchMockup";
import type { Product, CartItem, ProductSize, ProductColor } from "@/lib/types";
import { formatPrice, cn } from "@/lib/utils";
import { siteConfig } from "@/lib/config";

const MAX_QTY = 10;

// The 3D store loads only in the browser (WebGL), after the page shows.
const MerchShowroom = dynamic(() => import("@/components/merch/MerchShowroom"), {
  ssr: false,
  loading: () => <div className="h-[calc(100svh-64px)] min-h-[540px] lg:h-[min(100svh,980px)] lg:min-h-[640px] bg-[#2a1f1a]" />,
});

type Status =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "done"; id: string }
  | { kind: "error"; message: string; fallback: boolean };

const ERRORS: Record<string, string> = {
  consent_required: "Please tick the privacy box.",
  name_required: "Please write your name.",
  email_invalid: "Please check your e-mail address.",
  empty: "Your list is empty.",
  bad_item: "One item changed on our side. Remove it and add it again.",
  bad_qty: `Up to ${MAX_QTY} of each item.`,
  rate_limited: "Too many requests from here. Try again in an hour, or send it by e-mail.",
};

function Preview({ product, color, className }: { product: Product; color?: ProductColor; className?: string }) {
  const label = `${product.name}${color ? `, ${color.name}` : ""} (sample design)`;
  if (product.image) {
    return <Image src={product.image} alt={label} fill sizes="(max-width: 768px) 100vw, 40vw" className="object-cover" />;
  }
  return <MerchMockup kind={product.mockup ?? "tee"} color={color?.hex} label={label} className={cn("w-full h-full", className)} />;
}

function Swatches({
  colors,
  value,
  onChange,
  size = "sm",
}: {
  colors: ProductColor[];
  value?: ProductColor;
  onChange: (c: ProductColor) => void;
  size?: "sm" | "lg";
}) {
  return (
    <div className="flex gap-2" role="radiogroup" aria-label="Colour">
      {colors.map((c) => (
        <button
          key={c.name}
          type="button"
          role="radio"
          aria-checked={value?.name === c.name}
          aria-label={c.name}
          title={c.name}
          onClick={() => onChange(c)}
          className={cn(
            "rounded-full border border-white/30 transition-shadow",
            size === "lg" ? "w-11 h-11" : "w-8 h-8",
            value?.name === c.name && "ring-2 ring-offset-2 ring-offset-[#161414] ring-[#E8938C]"
          )}
          style={{ backgroundColor: c.hex }}
        />
      ))}
    </div>
  );
}

export function MerchStore({
  products,
  categories,
  orderEndpoint,
}: {
  products: Product[];
  categories: { id: string; label: string }[];
  orderEndpoint: string;
}) {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cardColor, setCardColor] = useState<Record<string, ProductColor>>({});
  const [active, setActive] = useState<Product | null>(null);
  const [selectedSize, setSelectedSize] = useState<ProductSize | undefined>();
  const [selectedColor, setSelectedColor] = useState<ProductColor | undefined>();
  const [quantity, setQuantity] = useState(1);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [form, setForm] = useState({ name: "", email: "", entity: "", country: "", note: "", consent: false, website: "" });
  const shownAt = useRef(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const cartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    shownAt.current = Date.now();
  }, []);

  // The app's store and this page sell one catalogue: organizers switch
  // items off or change a price in the app, and the page follows. If the
  // app can't be reached, the built-in list stays.
  const [live, setLive] = useState<Record<string, { on: boolean; price: number }> | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(orderEndpoint.replace(/\/order$/, "/catalog"), { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!Array.isArray(d?.products)) return;
        const next: Record<string, { on: boolean; price: number }> = Object.fromEntries(
          d.products.map((x: { id: string; on: boolean; price: number }) => [x.id, { on: x.on !== false, price: Number(x.price) }])
        );
        setLive(next);
        // Anything already in the list follows the live catalogue too.
        setCart((prev) =>
          prev
            .filter((i) => next[i.product.id]?.on !== false)
            .map((i) => (next[i.product.id] && Number.isFinite(next[i.product.id].price) ? { ...i, product: { ...i.product, price: next[i.product.id].price } } : i))
        );
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [orderEndpoint]);
  const catalogue = useMemo(
    () =>
      products
        .filter((p) => !live || live[p.id]?.on !== false)
        .map((p) => (live?.[p.id] && Number.isFinite(live[p.id].price) ? { ...p, price: live[p.id].price } : p)),
    [products, live]
  );

  // Escape closes the product sheet; focus moves into it when it opens.
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setActive(null);
    window.addEventListener("keydown", onKey);
    dialogRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  const filtered = catalogue.filter((p) => selectedCategory === "all" || p.category === selectedCategory);
  const count = cart.reduce((n, i) => n + i.quantity, 0);
  const subtotal = cart.reduce((sum, i) => sum + i.product.price * i.quantity, 0);

  const open = (p: Product) => {
    setActive(p);
    setSelectedSize(p.sizes?.length ? (p.sizes.includes("M") ? "M" : p.sizes[0]) : undefined);
    setSelectedColor(cardColor[p.id] ?? p.colors?.[0]);
    setQuantity(1);
  };

  const addItem = (p: Product, size: ProductSize | undefined, color: ProductColor | undefined, qty: number) => {
    setCart((prev) => {
      const i = prev.findIndex(
        (x) => x.product.id === p.id && x.selectedSize === size && x.selectedColor?.name === color?.name
      );
      if (i > -1) {
        const next = [...prev];
        next[i] = { ...next[i], quantity: Math.min(MAX_QTY, next[i].quantity + qty) };
        return next;
      }
      return [...prev, { product: p, quantity: qty, selectedSize: size, selectedColor: color }];
    });
    if (status.kind === "done") setStatus({ kind: "idle" });
  };

  const addToCart = () => {
    if (!active) return;
    addItem(active, selectedSize, selectedColor, quantity);
    setActive(null);
    // On phones the list sits under the products: bring it into view.
    if (window.matchMedia("(max-width: 1023px)").matches) {
      setTimeout(() => cartRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    }
  };

  const itemLine = (i: CartItem) =>
    `${i.quantity} × ${i.product.name}` +
    (i.selectedSize && i.selectedSize !== "ONE SIZE" ? `, size ${i.selectedSize}` : "") +
    (i.selectedColor ? `, ${i.selectedColor.name}` : "");

  const mailtoHref = () => {
    const body = [
      `Name: ${form.name}`,
      `E-mail: ${form.email}`,
      `LC / country: ${[form.entity, form.country].filter(Boolean).join(", ")}`,
      "",
      ...cart.map(itemLine),
      `Estimated total: ${formatPrice(subtotal)}`,
      "",
      form.note,
    ].join("\n");
    return `mailto:${siteConfig.supportEmail}?subject=${encodeURIComponent("EUROXPRO'27 merch pre-order")}&body=${encodeURIComponent(body)}`;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart.length || status.kind === "sending") return;
    if (!form.consent) {
      setStatus({ kind: "error", message: ERRORS.consent_required, fallback: false });
      return;
    }
    setStatus({ kind: "sending" });
    try {
      const res = await fetch(orderEndpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "omit",
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          entity: form.entity,
          country: form.country,
          note: form.note,
          consent: form.consent,
          website: form.website,
          elapsed: Date.now() - shownAt.current,
          items: cart.map((i) => ({
            id: i.product.id,
            size: i.selectedSize,
            color: i.selectedColor?.name,
            qty: i.quantity,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setStatus({ kind: "done", id: String(data.id || "") });
        setCart([]);
        return;
      }
      const code = String(data.error || "");
      setStatus({
        kind: "error",
        message: ERRORS[code] ?? "We could not save it right now. Send it by e-mail instead.",
        fallback: !(code in ERRORS) || code === "rate_limited",
      });
    } catch {
      setStatus({ kind: "error", message: "No connection to our server. Send it by e-mail instead.", fallback: true });
    }
  };

  const field =
    "w-full text-base px-3.5 py-3 bg-[#0C0C0C] text-[#FBFAF4] placeholder:text-[#8f8478] border border-white/15 rounded-xl focus:outline-none focus:border-[#E8938C]";
  const labelCls = "block text-sm font-medium text-[#FBFAF4] mb-1.5";

  return (
    <>
    <MerchShowroom products={catalogue} count={count} onAdd={addItem} />
    <div id="all-items" className="pt-12 sm:pt-16 pb-20 sm:pb-28 bg-black">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="font-serif-title text-4xl sm:text-5xl text-[#FBFAF4] mb-6">The whole collection</h2>
        <div className="mb-10 rounded-[20px] bg-[#1C1A1A] border border-white/10 px-5 py-4 max-w-3xl text-base text-[#D4C4B3]">
          <p>
            <strong className="font-semibold text-[#FBFAF4]">Pre-order, no payment.</strong> Pick what you want and send
            the form. We e-mail you when orders open, and you pay and collect at the congress.
          </p>
        </div>

        <div className="flex gap-x-6 mb-10 border-b border-white/15 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={selectedCategory === c.id}
              onClick={() => setSelectedCategory(c.id)}
              className={cn(
                "whitespace-nowrap py-3 -mb-px text-sm border-b-2 transition-colors",
                selectedCategory === c.id
                  ? "border-[#720000] text-[#FBFAF4] font-semibold"
                  : "border-transparent text-[#BCAF9F] hover:text-white"
              )}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-12 items-start">
          <div className="lg:col-span-2 grid sm:grid-cols-2 gap-x-8 gap-y-12">
            {filtered.map((p) => {
              const color = cardColor[p.id] ?? p.colors?.[0];
              return (
                <article key={p.id} className="flex flex-col justify-between">
                  <div>
                    <button
                      type="button"
                      onClick={() => open(p)}
                      aria-label={`Choose options for ${p.name}`}
                      className="block w-full aspect-[4/3] bg-[#EFE4D4] rounded-[14px] overflow-hidden relative merch-preview"
                    >
                      <Preview product={p} color={color} />
                    </button>
                    <div className="pt-4">
                      <p className="text-xs text-[#E8938C]">
                        {categories.find((c) => c.id === p.category)?.label ?? p.category}
                        {p.badge && <> · {p.badge}</>} · Sample design
                      </p>
                      <div className="flex items-baseline justify-between gap-4 mt-1">
                        <h2 className="font-serif-title text-xl text-[#FBFAF4] font-normal">{p.name}</h2>
                        <span className="text-base text-[#FBFAF4] tabular-nums whitespace-nowrap">{formatPrice(p.price)}</span>
                      </div>
                      <p className="text-sm text-[#D4C4B3] leading-relaxed line-clamp-2 mt-2 mb-4">{p.description}</p>
                      {p.colors && p.colors.length > 1 && (
                        <div className="mb-4">
                          <Swatches colors={p.colors} value={color} onChange={(c) => setCardColor((m) => ({ ...m, [p.id]: c }))} />
                        </div>
                      )}
                    </div>
                  </div>
                  <Button onClick={() => open(p)} variant="outline" className="w-full min-h-11 text-sm font-medium">
                    Choose options
                  </Button>
                </article>
              );
            })}
          </div>

          {/* Pre-order list and form */}
          <div
            ref={cartRef}
            id="preorder"
            data-lenis-prevent
            className="bg-[#161414] border border-white/10 rounded-xl p-5 sm:p-6 lg:sticky lg:top-28 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto scroll-mt-24"
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-4">
              <h2 className="font-serif-title text-xl text-[#FBFAF4]">Your pre-order</h2>
              <span className="text-sm text-[#BCAF9F] tabular-nums">
                {count} {count === 1 ? "item" : "items"}
              </span>
            </div>

            {status.kind === "done" ? (
              <div className="text-center py-6" role="status">
                <div className="w-12 h-12 bg-[#720000] text-[#FBFAF4] rounded-full flex items-center justify-center mx-auto mb-3">
                  <Check size={24} />
                </div>
                <h3 className="font-serif-title text-xl text-[#FBFAF4] mb-2">Got it, thank you</h3>
                <p className="text-sm text-[#D4C4B3] leading-relaxed mb-4">
                  Your pre-order is saved. We will e-mail {form.email} when orders open. Nothing is charged now.
                </p>
                {status.id && <p className="text-xs text-[#8f8478] mb-4">Reference: {status.id}</p>}
                <Button variant="outline" size="sm" onClick={() => setStatus({ kind: "idle" })}>
                  Add more items
                </Button>
              </div>
            ) : cart.length === 0 ? (
              <p className="text-center py-8 text-[#BCAF9F] text-sm leading-relaxed">
                Nothing here yet. Choose an item to add it.
              </p>
            ) : (
              <div>
                <ul data-lenis-prevent className="space-y-3 max-h-64 overflow-y-auto mb-4 pr-1">
                  {cart.map((item, idx) => (
                    <li key={idx} className="flex items-center gap-3 pb-3 border-b border-white/10">
                      <div className="w-14 h-11 shrink-0 rounded-md bg-[#EFE4D4] overflow-hidden relative">
                        <Preview product={item.product} color={item.selectedColor} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#FBFAF4] truncate">{item.product.name}</p>
                        <p className="text-xs text-[#BCAF9F]">
                          {item.quantity} × {formatPrice(item.product.price)}
                          {item.selectedSize && item.selectedSize !== "ONE SIZE" && ` · ${item.selectedSize}`}
                          {item.selectedColor && ` · ${item.selectedColor.name}`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCart(cart.filter((_, i) => i !== idx))}
                        className="w-11 h-11 -mr-2 flex items-center justify-center text-[#BCAF9F] hover:text-[#E8938C]"
                        aria-label={`Remove ${item.product.name}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </li>
                  ))}
                </ul>

                <div className="flex justify-between items-baseline mb-1">
                  <span className="text-sm text-[#FBFAF4]">Estimated total</span>
                  <span className="text-xl font-semibold text-[#E8938C] tabular-nums">{formatPrice(subtotal)}</span>
                </div>
                <p className="text-xs text-[#BCAF9F] mb-6">Prices may change before orders open. Nothing is charged now.</p>

                <form onSubmit={submit} className="space-y-4" noValidate={false}>
                  <div>
                    <label htmlFor="order-name" className={labelCls}>Full name</label>
                    <input id="order-name" name="name" required autoComplete="name" minLength={2} maxLength={100} value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })} className={field} />
                  </div>
                  <div>
                    <label htmlFor="order-email" className={labelCls}>E-mail</label>
                    <input id="order-email" name="email" type="email" required autoComplete="email" maxLength={200} value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })} className={field} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="order-entity" className={labelCls}>LC</label>
                      <input id="order-entity" name="entity" autoComplete="organization" maxLength={100} value={form.entity}
                        onChange={(e) => setForm({ ...form, entity: e.target.value })} placeholder="e.g. Milano" className={field} />
                    </div>
                    <div>
                      <label htmlFor="order-country" className={labelCls}>Country</label>
                      <input id="order-country" name="country" autoComplete="country-name" maxLength={60} value={form.country}
                        onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="e.g. Italy" className={field} />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="order-note" className={labelCls}>Note <span className="text-[#8f8478] font-normal">(optional)</span></label>
                    <textarea id="order-note" name="note" rows={2} maxLength={500} value={form.note}
                      onChange={(e) => setForm({ ...form, note: e.target.value })} className={cn(field, "resize-y")} />
                  </div>

                  {/* Left empty by people; bots that fill every field give themselves away. */}
                  <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
                    <label htmlFor="order-website">Website</label>
                    <input id="order-website" name="website" tabIndex={-1} autoComplete="off" value={form.website}
                      onChange={(e) => setForm({ ...form, website: e.target.value })} />
                  </div>

                  <label className="flex gap-3 items-start text-sm text-[#D4C4B3] leading-relaxed cursor-pointer">
                    <input type="checkbox" required checked={form.consent}
                      onChange={(e) => setForm({ ...form, consent: e.target.checked })}
                      className="mt-1 w-5 h-5 shrink-0 accent-[#720000]" />
                    <span>
                      I agree that EUROXPRO&apos;27 keeps these details to handle my pre-order, as described below.
                    </span>
                  </label>
                  <details className="text-xs text-[#BCAF9F] leading-relaxed">
                    <summary className="cursor-pointer text-[#E8938C] py-1">Privacy notice (KVKK)</summary>
                    <p className="mt-2">
                      The EUROXPRO&apos;27 Organising Committee (AIESEC in Türkiye) uses your name, e-mail, LC, country,
                      note and chosen items only to plan merch production and contact you about this pre-order. They are
                      stored in our delegate app database (Upstash, EU/US servers) and sent by e-mail to{" "}
                      {siteConfig.supportEmail} (Google), so they are transferred abroad with your consent. We delete them
                      six months after the congress. To see, fix or delete your data, write to {siteConfig.supportEmail}.
                    </p>
                  </details>

                  {status.kind === "error" && (
                    <div role="alert" className="rounded-xl border border-[#E8938C]/40 bg-[#2a1414] px-4 py-3 text-sm text-[#FBFAF4]">
                      <p>{status.message}</p>
                      {status.fallback && (
                        <a href={mailtoHref()} className="mt-2 inline-flex items-center gap-2 text-[#E8938C] underline underline-offset-4">
                          <Mail size={14} /> Send by e-mail
                        </a>
                      )}
                    </div>
                  )}

                  <Button type="submit" variant="primary" className="w-full min-h-12 text-sm" disabled={status.kind === "sending"}>
                    <Send size={15} /> {status.kind === "sending" ? "Sending…" : "Send pre-order"}
                  </Button>
                </form>
              </div>
            )}
          </div>
        </div>

        {active && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/70"
            onClick={(e) => e.target === e.currentTarget && setActive(null)}
          >
            <div
              ref={dialogRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby="merch-dialog-title"
              data-lenis-prevent
              className="bg-[#161414] w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-xl p-5 sm:p-6 relative border border-white/10 shadow-2xl outline-none"
            >
              <button
                type="button"
                onClick={() => setActive(null)}
                className="absolute top-7 right-7 sm:top-8 sm:right-8 w-11 h-11 rounded-full bg-[#0C0C0C]/75 flex items-center justify-center text-[#FBFAF4] hover:bg-[#0C0C0C] z-10"
                aria-label="Close"
              >
                <X size={20} />
              </button>

              <div className="aspect-[4/3] relative overflow-hidden rounded-xl mb-4 bg-[#EFE4D4]">
                <Preview product={active} color={selectedColor} />
              </div>

              <h3 id="merch-dialog-title" className="font-serif-title text-2xl text-[#FBFAF4] mb-1 pr-8">{active.name}</h3>
              <p className="text-sm text-[#BCAF9F] mb-2 leading-relaxed">{active.description}</p>
              <p className="text-xl font-semibold text-[#E8938C] mb-5 tabular-nums">{formatPrice(active.price)}</p>

              {active.colors && active.colors.length > 0 && (
                <div className="mb-5">
                  <p className="text-sm font-medium text-[#FBFAF4] mb-2">
                    Colour: <span className="text-[#E8938C]">{selectedColor?.name}</span>
                  </p>
                  <Swatches colors={active.colors} value={selectedColor} onChange={setSelectedColor} size="lg" />
                </div>
              )}

              {active.sizes && active.sizes.length > 1 && (
                <div className="mb-5">
                  <p className="text-sm font-medium text-[#FBFAF4] mb-2">Size</p>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Size">
                    {active.sizes.map((s) => (
                      <button
                        key={s}
                        type="button"
                        role="radio"
                        aria-checked={selectedSize === s}
                        onClick={() => setSelectedSize(s)}
                        className={cn(
                          "min-w-11 h-11 px-3 text-sm font-semibold border rounded-xl transition-colors",
                          selectedSize === s ? "border-[#720000] bg-[#720000] text-white" : "border-white/15 text-[#D4C4B3] hover:border-white/50"
                        )}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-4 mb-6">
                <p className="text-sm font-medium text-[#FBFAF4]">Quantity</p>
                <div className="flex items-center border border-white/15 rounded-xl">
                  <button type="button" onClick={() => setQuantity(Math.max(1, quantity - 1))} aria-label="One less"
                    className="w-11 h-11 flex items-center justify-center text-[#D4C4B3] hover:text-white disabled:opacity-40" disabled={quantity <= 1}>
                    <Minus size={16} />
                  </button>
                  <span className="w-8 text-center text-base font-semibold text-[#FBFAF4] tabular-nums" aria-live="polite">{quantity}</span>
                  <button type="button" onClick={() => setQuantity(Math.min(MAX_QTY, quantity + 1))} aria-label="One more"
                    className="w-11 h-11 flex items-center justify-center text-[#D4C4B3] hover:text-white disabled:opacity-40" disabled={quantity >= MAX_QTY}>
                    <Plus size={16} />
                  </button>
                </div>
              </div>

              <Button onClick={addToCart} variant="primary" className="w-full min-h-12 text-sm">
                Add to pre-order · {formatPrice(active.price * quantity)}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
    </>
  );
}
