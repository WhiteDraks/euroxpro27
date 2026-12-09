"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X, ShoppingBag, Check, Move3d } from "lucide-react";
import type { Product, ProductColor, ProductSize } from "@/lib/types";
import { formatPrice, cn } from "@/lib/utils";
import type { ShowroomEngine, ShowroomInstance } from "./showroom3d";
import { PRODUCT_ZONE } from "./showroom3d-zones";

// ============================================================
// The walk-in 3D store at the top of /merch. The scene lives in
// showroom3d.ts (three.js, loaded only on this page); this file
// draws the title, the zone buttons and the product panel over it
// and hands picks to the pre-order list in MerchStore.
// If WebGL is missing, it shows a plain title and the grid below
// still works.
// ============================================================

const ZONE_LABELS = ["Whole store", "Hoodies & tees", "Caps & journals", "Bags & keepsakes"];

type Focus = { key: string; product: Product; color?: ProductColor };

const SHORT: Record<string, string> = {
  "hoodie-navy": "Hoodie",
  "tshirt-white": "Tee",
  "cap-navy": "Cap",
  notebook: "Journal",
  "tote-bag": "Tote",
  "pin-set": "Pin set",
  "sticker-pack": "Stickers",
  keychain: "Keychain",
};

export default function MerchShowroom({
  products,
  count,
  onAdd,
}: {
  products: Product[];
  count: number;
  onAdd: (p: Product, size: ProductSize | undefined, color: ProductColor | undefined, qty: number) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ShowroomEngine | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [zone, setZone] = useState(0);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [size, setSize] = useState<ProductSize | undefined>();
  const [hover, setHover] = useState<{ label: string; x: number; y: number } | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const [hint, setHint] = useState(true);

  // One shelf item per colour, so every colourway is on display.
  // The full catalogue is used for the scene (built once); items an
  // organizer switched off are hidden with setAvailable.
  const productsRef = useRef(products);
  useEffect(() => {
    productsRef.current = products;
  }, [products]);
  const [instances] = useState<ShowroomInstance[]>(() => {
    const out: ShowroomInstance[] = [];
    for (const p of products) {
      if (p.colors?.length) for (const c of p.colors) out.push({ key: `${p.id}:${c.name}`, productId: p.id, colorName: c.name, colorHex: c.hex });
      else out.push({ key: p.id, productId: p.id });
    }
    return out;
  });

  // for event handlers (always the newest list) and for drawing
  const productById = (id: string) => productsRef.current.find((p) => p.id === id);
  const productOf = (id: string) => products.find((p) => p.id === id);

  /** Opens one shelf item; walks to its corner first if it is elsewhere. */
  const openItem = (inst: ShowroomInstance) => {
    const p = productById(inst.productId);
    const engine = engineRef.current;
    if (!p || !engine) return;
    const color = p.colors?.find((c) => c.name === inst.colorName) ?? p.colors?.[0];
    setFocus({ key: inst.key, product: p, color });
    setSize(p.sizes?.length ? (p.sizes.includes("M") ? "M" : p.sizes[0]) : undefined);
    setAdded(null);
    setHint(false);
    setHover(null);
    const z = PRODUCT_ZONE[inst.productId];
    if (z !== undefined && zone !== 0 && zone !== z) engine.goZone(z);
    engine.focus(inst.key);
  };

  const openItemRef = useRef(openItem);
  useEffect(() => {
    openItemRef.current = openItem;
  });

  function close() {
    engineRef.current?.unfocus();
    setFocus(null);
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let engine: ShowroomEngine | null = null;
    const gl = (() => {
      try {
        const c = document.createElement("canvas");
        return !!(c.getContext("webgl2") || c.getContext("webgl"));
      } catch {
        return false;
      }
    })();
    if (!gl) {
      queueMicrotask(() => setStatus("failed"));
      return;
    }
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mobile = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
    import("./showroom3d")
      .then(({ createShowroom }) =>
        createShowroom(
          canvas,
          instances,
          {
            onPick: (key) => {
              const inst = instances.find((i) => i.key === key);
              if (inst) openItemRef.current(inst);
            },
            onHover: (key, x, y) => {
              if (!key) return setHover(null);
              const inst = instances.find((i) => i.key === key);
              const p = inst && productById(inst.productId);
              if (!p) return setHover(null);
              const short = p.name.replace(/^EUROXPRO'27\s*/i, "");
              setHover({ label: `${inst?.colorName ? inst.colorName + " · " : ""}${short} · ${formatPrice(p.price)}`, x, y });
            },
            onZone: setZone,
            onSwipeFocus: () => close(),
          },
          { reducedMotion, mobile }
        )
      )
      .then((e) => {
        if (cancelled) return e.dispose();
        engine = e;
        engineRef.current = e;
        e.setAvailable(new Set(productsRef.current.map((p) => p.id)));
        setStatus("ready");
      })
      .catch(() => !cancelled && setStatus("failed"));
    return () => {
      cancelled = true;
      engine?.dispose();
      engineRef.current = null;
    };
  }, [instances]);

  // Organizer switched an item off in the app: take it off the shelf.
  useEffect(() => {
    engineRef.current?.setAvailable(new Set(products.map((p) => p.id)));
  }, [products, status]);

  // Tell the scene how much room the panel takes, so the product sits beside it.
  useEffect(() => {
    const wrap = wrapRef.current;
    const panelEl = panelRef.current;
    const engine = engineRef.current;
    if (!wrap || !engine) return;
    const update = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      const side = w >= 900 ? "left" : "bottom";
      if (!panelEl) return engine.setPanel(side, side === "left" ? 0.36 : 0.5);
      const r = panelEl.getBoundingClientRect();
      if (side === "left") engine.setPanel("left", Math.min(0.5, (r.right - wrap.getBoundingClientRect().left + 16) / w));
      else engine.setPanel("bottom", Math.min(0.7, (r.height + 12) / h), 112 / h);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(wrap);
    if (panelEl) ro.observe(panelEl);
    return () => ro.disconnect();
  }, [focus, status]);

  useEffect(() => {
    if (!focus) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus]);

  // keep the product in the panel in step with live prices
  const live = focus ? products.find((p) => p.id === focus.product.id) ?? focus.product : null;

  const pickColor = (c: ProductColor) => {
    if (!focus) return;
    setFocus({ ...focus, color: c });
    engineRef.current?.setColor(c.hex);
  };

  const add = () => {
    if (!focus || !live) return;
    onAdd(live, size, focus.color, 1);
    setAdded(live.name);
  };

  const goZone = (i: number) => {
    setHint(false);
    engineRef.current?.goZone(i);
  };

  const failed = status === "failed";
  const onShelf = instances.filter((i) => products.some((p) => p.id === i.productId));
  const inCorner = zone === 0 ? onShelf : onShelf.filter((i) => PRODUCT_ZONE[i.productId] === zone);
  // prev/next in the panel walks through the focused item's corner
  const focusZone = focus ? PRODUCT_ZONE[instances.find((i) => i.key === focus.key)?.productId ?? ""] : undefined;
  const siblings = focus ? onShelf.filter((i) => PRODUCT_ZONE[i.productId] === focusZone) : [];
  const step = (d: number) => {
    if (!focus || siblings.length < 2) return;
    const i = siblings.findIndex((x) => x.key === focus.key);
    openItem(siblings[(i + d + siblings.length) % siblings.length]);
  };

  return (
    <section
      aria-label="EUROXPRO'27 merch store"
      className={cn(
        "relative w-full overflow-hidden bg-[#2a1f1a] text-[#FBFAF4] select-none",
        failed ? "min-h-[300px]" : "h-[calc(100svh-64px)] min-h-[540px] lg:h-[min(100svh,980px)] lg:min-h-[640px]"
      )}
    >
      <div ref={wrapRef} className="absolute inset-0">
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={cn("block w-full h-full transition-opacity duration-700 touch-pan-y cursor-grab", status === "ready" ? "opacity-100" : "opacity-0")}
          style={focus ? { touchAction: "none" } : undefined}
        />
      </div>

      {/* top shade so the white header and title read on the cream wall */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-[#140d0b]/85 via-[#140d0b]/45 to-transparent" />
      {!failed && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#1a1210]/75 to-transparent" />
      )}

      {/* title */}
      <div
        className={cn(
          "pointer-events-none absolute left-0 right-0 top-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-[4.75rem] lg:pt-24 transition-opacity duration-500",
          focus && "opacity-0"
        )}
      >
        <p className="text-sm text-[#F7E5D0]/85">EUROXPRO&apos;27 store · pre-order</p>
        <h1
          className={cn(
            "font-serif-title leading-[0.9] tracking-[-0.02em] mt-1 origin-top-left transition-all duration-700",
            zone === 0 ? "text-[3rem] sm:text-7xl lg:text-[6.5rem]" : "text-[2rem] sm:text-4xl"
          )}
        >
          Merch
        </h1>
        <p className={cn("transition-opacity duration-500", zone === 0 ? "opacity-100" : "opacity-0")}>
        <span className="block mt-3 text-base sm:text-lg text-[#FBFAF4] max-w-sm [text-shadow:0_1px_12px_rgba(0,0,0,0.6)]">
          Walk around, tap anything to look closer. Pay at the congress.
        </span>
        </p>
      </div>

      {/* list button */}
      <a
        href="#preorder"
        className="absolute right-4 sm:right-6 lg:right-8 top-[4.5rem] lg:top-24 z-10 inline-flex items-center gap-2 min-h-11 px-4 rounded-full bg-[#0C0C0C]/70 border border-white/15 text-sm font-medium hover:bg-[#0C0C0C]"
      >
        <ShoppingBag size={16} /> <span className="hidden sm:inline">Your list</span>
        <span className="tabular-nums min-w-5 h-5 px-1.5 rounded-full bg-[#720000] text-xs inline-flex items-center justify-center">{count}</span>
      </a>

      {status === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none" role="status">
          <span className="inline-flex items-center gap-3 text-sm text-[#F7E5D0]/80">
            <span className="w-4 h-4 rounded-full border-2 border-[#F7E5D0]/30 border-t-[#F7E5D0] animate-spin" /> Opening the store…
          </span>
        </div>
      )}

      {/* hover label */}
      {hover && !focus && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full -mt-3 whitespace-nowrap rounded-full bg-[#0C0C0C]/85 px-3.5 py-1.5 text-sm"
          style={{ left: hover.x, top: hover.y - 10 }}
        >
          {hover.label}
        </div>
      )}

      {/* zone controls */}
      {status === "ready" && (
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 pb-5 sm:pb-7 px-4 flex flex-col items-center gap-3 transition-all duration-500",
            focus ? "opacity-0 translate-y-4 pointer-events-none" : "opacity-100"
          )}
        >
          {hint && (
            <p className="inline-flex items-center gap-2 text-sm text-[#F7E5D0]/85">
              <Move3d size={16} /> <span className="sm:hidden">Drag to walk, tap a product</span>
              <span className="hidden sm:inline">Drag to walk around, click a product to look closer</span>
            </p>
          )}
          {/* what is in this corner, as big tap targets (phones) */}
          <div
            data-lenis-prevent
            className="md:hidden w-[calc(100%+2rem)] -mx-4 px-4 flex gap-2 overflow-x-auto snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            aria-label="Products here"
          >
            {inCorner.map((i) => {
              const p = productOf(i.productId);
              if (!p) return null;
              const hex = p.colors?.find((c) => c.name === i.colorName)?.hex;
              return (
                <button
                  key={i.key}
                  type="button"
                  onClick={() => openItem(i)}
                  className="snap-start shrink-0 inline-flex items-center gap-2 min-h-11 pl-2.5 pr-3.5 rounded-full bg-[#0C0C0C]/75 border border-white/15 text-sm whitespace-nowrap active:bg-[#720000]"
                >
                  <span
                    className="w-5 h-5 rounded-full border border-white/40 shrink-0"
                    style={{ background: hex ?? "linear-gradient(135deg,#d4ae5f,#720000)" }}
                    aria-hidden="true"
                  />
                  {i.colorName ? `${i.colorName} ` : ""}
                  {SHORT[i.productId] ?? p.name}
                  <span className="text-[#BCAF9F] tabular-nums">{formatPrice(p.price).replace(".00", "")}</span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2 rounded-full bg-[#0C0C0C]/75 border border-white/10 p-1.5 max-w-full">
            <button type="button" onClick={() => goZone(zone - 1)} aria-label="Previous corner" className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center hover:bg-white/10">
              <ChevronLeft size={20} />
            </button>
            <div className="hidden md:flex items-center gap-1">
              {ZONE_LABELS.map((z, i) => (
                <button
                  key={z}
                  type="button"
                  aria-pressed={zone === i}
                  onClick={() => goZone(i)}
                  className={cn("min-h-11 px-4 rounded-full text-sm whitespace-nowrap transition-colors", zone === i ? "bg-[#720000] text-white font-semibold" : "text-[#F7E5D0]/85 hover:text-white")}
                >
                  {z}
                </button>
              ))}
            </div>
            <div className="md:hidden min-w-[9.5rem] text-center">
              <p className="text-sm font-semibold" aria-live="polite">{ZONE_LABELS[zone]}</p>
              <div className="flex justify-center gap-1.5 mt-1" aria-hidden="true">
                {ZONE_LABELS.map((z, i) => (
                  <span key={z} className={cn("h-1.5 rounded-full transition-all", zone === i ? "w-4 bg-[#E8938C]" : "w-1.5 bg-white/35")} />
                ))}
              </div>
            </div>
            <button type="button" onClick={() => goZone(zone + 1)} aria-label="Next corner" className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center hover:bg-white/10">
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      )}

      {/* keyboard and screen-reader way in */}
      {status === "ready" && (
        <ul className="sr-only">
          {instances.map((i) => {
            const p = productOf(i.productId);
            if (!p || !products.some((x) => x.id === p.id)) return null;
            return (
              <li key={i.key}>
                <button type="button" onClick={() => openItem(i)}>
                  View {i.colorName ? `${i.colorName} ` : ""}
                  {p.name}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* product panel */}
      {focus && live && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={live.name}
          className={cn(
            "absolute z-20 bg-[#0C0C0C]/88 backdrop-blur-sm border border-white/10 text-[#FBFAF4] shadow-2xl panel-in",
            "inset-x-0 bottom-0 rounded-t-3xl px-5 pt-5 pb-6",
            "min-[900px]:inset-x-auto min-[900px]:left-8 min-[900px]:bottom-8 min-[900px]:w-[380px] min-[900px]:rounded-3xl min-[900px]:p-7"
          )}
        >
          <button
            type="button"
            onClick={close}
            aria-label="Back to the store"
            className="absolute top-3 right-3 w-11 h-11 rounded-full flex items-center justify-center text-[#F7E5D0] hover:bg-white/10"
          >
            <X size={20} />
          </button>
          {siblings.length > 1 && (
            <div className="absolute top-3 right-14 flex">
              <button type="button" onClick={() => step(-1)} aria-label="Previous product" className="w-11 h-11 rounded-full flex items-center justify-center text-[#F7E5D0] hover:bg-white/10">
                <ChevronLeft size={20} />
              </button>
              <button type="button" onClick={() => step(1)} aria-label="Next product" className="w-11 h-11 rounded-full flex items-center justify-center text-[#F7E5D0] hover:bg-white/10">
                <ChevronRight size={20} />
              </button>
            </div>
          )}
          <p className="text-xs text-[#E8938C] pr-36">
            {siblings.length > 1 ? `${siblings.findIndex((x) => x.key === focus.key) + 1} of ${siblings.length} · ` : ""}drag to turn it
          </p>
          <h2 className="font-serif-title text-2xl min-[900px]:text-[1.9rem] leading-tight mt-1">{live.name.replace(/^EUROXPRO'27\s*/i, "")}</h2>
          <p className="text-xl font-semibold tabular-nums mt-1.5">{formatPrice(live.price)}</p>
          <p className="text-sm text-[#BCAF9F] mt-1 line-clamp-2">{live.description}</p>

          {live.colors && live.colors.length > 0 && (
            <div className="mt-4">
              <p className="text-sm text-[#D4C4B3] mb-2">
                Colour: <span className="text-[#FBFAF4] font-medium">{focus.color?.name}</span>
              </p>
              <div className="flex gap-2.5" role="radiogroup" aria-label="Colour">
                {live.colors.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    role="radio"
                    aria-checked={focus.color?.name === c.name}
                    aria-label={c.name}
                    title={c.name}
                    onClick={() => pickColor(c)}
                    className={cn(
                      "w-10 h-10 rounded-full border border-white/30 transition-shadow",
                      focus.color?.name === c.name && "ring-2 ring-offset-2 ring-offset-[#0C0C0C] ring-[#E8938C]"
                    )}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>
          )}

          {live.sizes && live.sizes.length > 1 && (
            <div className="mt-4">
              <p className="text-sm text-[#D4C4B3] mb-2">Size</p>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Size">
                {live.sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={size === s}
                    onClick={() => setSize(s)}
                    className={cn(
                      "min-w-11 h-11 px-2.5 text-sm font-semibold rounded-xl border transition-colors",
                      size === s ? "bg-[#720000] border-[#720000] text-white" : "border-white/15 text-[#D4C4B3] hover:border-white/50"
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              onClick={add}
              className="flex-1 min-h-12 rounded-full bg-[#720000] hover:bg-[#8a0a0a] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {added ? <><Check size={16} /> Added · add another</> : <>Add to pre-order</>}
            </button>
          </div>
          {added && (
            <p className="mt-3 text-sm text-[#D4C4B3]" role="status">
              In your list.{" "}
              <a href="#preorder" onClick={close} className="text-[#E8938C] underline underline-offset-4">
                Send the pre-order
              </a>{" "}
              or keep looking.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
