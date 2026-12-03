"use client";

import { useState } from "react";
import Image from "next/image";
import { ShoppingBag, Check, Trash2, Send, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import type { Product, CartItem, ProductSize, ProductColor } from "@/lib/types";
import { formatPrice, cn } from "@/lib/utils";
import { siteConfig } from "@/lib/config";

export function MerchStore({
  products,
  categories,
}: {
  products: Product[];
  categories: { id: string; label: string }[];
  instructions: string;
}) {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [activeModalProduct, setActiveModalProduct] = useState<Product | null>(null);

  // Variant selection states in modal
  const [selectedSize, setSelectedSize] = useState<ProductSize | undefined>(undefined);
  const [selectedColor, setSelectedColor] = useState<ProductColor | undefined>(undefined);
  const [quantity, setQuantity] = useState(1);

  // Order submission state
  const [orderSubmitted, setOrderSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    entity: "",
    notes: "",
  });

  const filteredProducts = products.filter(
    (p) => selectedCategory === "all" || p.category === selectedCategory
  );

  const openProductModal = (product: Product) => {
    setActiveModalProduct(product);
    setSelectedSize(product.sizes ? product.sizes[0] : undefined);
    setSelectedColor(product.colors ? product.colors[0] : undefined);
    setQuantity(1);
  };

  const addToCart = () => {
    if (!activeModalProduct) return;
    const existingIndex = cart.findIndex(
      (item) =>
        item.product.id === activeModalProduct.id &&
        item.selectedSize === selectedSize &&
        item.selectedColor?.name === selectedColor?.name
    );

    if (existingIndex > -1) {
      const updated = [...cart];
      updated[existingIndex].quantity += quantity;
      setCart(updated);
    } else {
      setCart([
        ...cart,
        {
          product: activeModalProduct,
          quantity,
          selectedSize,
          selectedColor,
        },
      ]);
    }
    setActiveModalProduct(null);
  };

  const removeFromCart = (index: number) => {
    setCart(cart.filter((_, i) => i !== index));
  };

  const cartSubtotal = cart.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );

  const handleOrderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    // No order backend yet: hand the request to the visitor's email app.
    const lines = cart.map(
      (item) =>
        `- ${item.quantity} × ${item.product.name}` +
        (item.selectedSize ? `, size ${item.selectedSize}` : "") +
        (item.selectedColor ? `, ${item.selectedColor.name}` : "")
    );
    const body = [
      `Name: ${formData.name}`,
      `Email: ${formData.email}`,
      `Entity: ${formData.entity}`,
      "",
      "Items:",
      ...lines,
      "",
      formData.notes,
    ].join("\n");
    window.location.href = `mailto:${siteConfig.supportEmail}?subject=${encodeURIComponent("EUROXPRO'27 merch pre-order interest")}&body=${encodeURIComponent(body)}`;
    setOrderSubmitted(true);
  };

  return (
    <div className="pt-10 sm:pt-14 pb-20 sm:pb-28 bg-black">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Notice on illustrative nature */}
        <div className="mb-10 rounded-[20px] bg-[#1C1A1A] border border-white/10 px-5 py-4 max-w-3xl text-base text-[#D4C4B3]">
          <p>
            <strong className="font-semibold text-[#FBFAF4]">Preview only.</strong> Nothing is charged here. Tell us what you
            want and we will share how to pay later.
          </p>
          <p className="mt-2">
            To book merch, e-mail{" "}
            <a
              href={`mailto:${siteConfig.contactEmail}?subject=${encodeURIComponent("EUROXPRO'27 merch booking")}`}
              className="font-semibold text-[#E8938C] underline decoration-2 underline-offset-4 whitespace-nowrap hover:text-white"
            >
              {siteConfig.contactEmail}
            </a>{" "}
            with the item, size and quantity.
          </p>
        </div>

        {/* Categories */}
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
          {/* Products Grid */}
          <div className="lg:col-span-2 grid sm:grid-cols-2 gap-x-8 gap-y-12">
            {filteredProducts.map((p) => (
              <Card key={p.id} className="bg-transparent border-0 rounded-none flex flex-col justify-between group">
                <div>
                  <div className="aspect-[4/3] bg-[#1C1A1A] overflow-hidden relative">
                    {p.image ? (
                      <Image
                        src={p.image}
                        alt={p.name}
                        fill
                        sizes="(max-width: 768px) 100vw, 40vw"
                        className="object-cover object-center img-zoom"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ShoppingBag size={28} className="text-[#E8938C]" />
                      </div>
                    )}

                  </div>
                  <div className="pt-4">
                    <p className="text-xs text-[#E8938C]">
                      {categories.find((c) => c.id === p.category)?.label ?? p.category}
                      {p.badge && <> · {p.badge}</>} · Sample design
                    </p>
                    <div className="flex items-baseline justify-between gap-4 mt-1">
                      <h2 className="font-serif-title text-xl text-[#FBFAF4] font-normal">{p.name}</h2>
                      <span className="text-base text-[#FBFAF4] tabular-nums whitespace-nowrap">
                        {formatPrice(p.price)}
                      </span>
                    </div>
                    <p className="text-sm text-[#D4C4B3] leading-relaxed line-clamp-2 mt-2 mb-4">
                      {p.description}
                    </p>
                  </div>
                </div>
                <div>
                  <Button
                    onClick={() => openProductModal(p)}
                    variant="outline"
                    className="w-full text-xs py-2 font-medium"
                  >
                    Select &amp; Configure
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          {/* Cart & Expression of Interest Drawer */}
          <div className="bg-[#161414] border border-white/10 rounded-xl p-6 sticky top-28">
            <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-4">
              <h2 className="font-serif-title text-xl text-[#FBFAF4]">Pre-Order Cart</h2>
              <Badge variant="burgundy">{cart.reduce((n, i) => n + i.quantity, 0)} items</Badge>
            </div>

            {cart.length === 0 ? (
              <div className="text-center py-8 text-[#BCAF9F] text-xs leading-relaxed">
                Your cart is empty. Select products from the collection above to configure your pre-order interest.
              </div>
            ) : orderSubmitted ? (
              <div className="text-center py-6">
                <div className="w-12 h-12 bg-green-500/15 text-green-400 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Check size={24} />
                </div>
                <h4 className="font-serif-title font-bold text-lg text-[#FBFAF4] mb-2">Almost done</h4>
                <p className="text-xs text-[#BCAF9F] leading-relaxed mb-4">
                  Thank you, {formData.name}. Your email app should have opened with your pre-order request ready to send. Press send there to register your interest with the Organizing Committee (no payment is taken), or write to {siteConfig.supportEmail}.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setOrderSubmitted(false);
                    setCart([]);
                  }}
                >
                  Start New Request
                </Button>
              </div>
            ) : (
              <div>
                <div data-lenis-prevent className="space-y-4 max-h-64 overflow-y-auto mb-4 pr-1">
                  {cart.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-3 text-xs pb-3 border-b border-white/10">
                      <div className="min-w-0">
                        <p className="font-medium text-[#FBFAF4] truncate">{item.product.name}</p>
                        <p className="text-[11px] text-[#BCAF9F]">
                          {item.quantity}x @ {formatPrice(item.product.price)}
                          {item.selectedSize && ` · ${item.selectedSize}`}
                          {item.selectedColor && ` · ${item.selectedColor.name}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-[#E8938C]">
                          {formatPrice(item.product.price * item.quantity)}
                        </span>
                        <button
                          onClick={() => removeFromCart(idx)}
                          className="text-[#BCAF9F] hover:text-red-400 transition-colors"
                          aria-label="Remove item"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-white/10 mb-6">
                  <div className="flex justify-between items-baseline mb-1">
                    <span className="text-xs font-semibold text-[#FBFAF4]">Estimated Subtotal:</span>
                    <span className="text-xl font-bold text-[#E8938C]">{formatPrice(cartSubtotal)}</span>
                  </div>
                  <span className="text-[10px] text-[#BCAF9F] block">
                    No payment is collected at this stage.
                  </span>
                </div>

                {/* Reservation Form */}
                <form onSubmit={handleOrderSubmit} className="space-y-3">
                  <div>
                    <label htmlFor="order-name" className="block text-[11px] font-semibold text-[#FBFAF4] mb-1">Your Full Name</label>
                    <input
                      type="text"
                      required
                      id="order-name"
                      name="name"
                      autoComplete="name"
                      maxLength={100}
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g. Maria Rossi"
                      className="w-full text-base sm:text-xs px-3 py-2 border border-white/10 rounded-xl focus:outline-none focus:border-[#720000]"
                    />
                  </div>
                  <div>
                    <label htmlFor="order-email" className="block text-[11px] font-semibold text-[#FBFAF4] mb-1">Email Address</label>
                    <input
                      type="email"
                      required
                      id="order-email"
                      name="email"
                      autoComplete="email"
                      maxLength={200}
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="maria@aiesec.net"
                      className="w-full text-base sm:text-xs px-3 py-2 border border-white/10 rounded-xl focus:outline-none focus:border-[#720000]"
                    />
                  </div>
                  <div>
                    <label htmlFor="order-entity" className="block text-[11px] font-semibold text-[#FBFAF4] mb-1">AIESEC Entity / LC</label>
                    <input
                      type="text"
                      id="order-entity"
                      name="entity"
                      autoComplete="organization"
                      maxLength={100}
                      value={formData.entity}
                      onChange={(e) => setFormData({ ...formData, entity: e.target.value })}
                      placeholder="e.g. AIESEC in Italy"
                      className="w-full text-base sm:text-xs px-3 py-2 border border-white/10 rounded-xl focus:outline-none focus:border-[#720000]"
                    />
                  </div>
                  <Button type="submit" variant="primary" className="w-full text-xs py-2.5 mt-2">
                    <Send size={13} /> Submit Pre-Order Expression
                  </Button>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Modal for Variant Configuration */}
        {activeModalProduct && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <div className="bg-[#161414] rounded-xl max-w-lg w-full p-6 relative border border-white/10 shadow-2xl">
              <button
                onClick={() => setActiveModalProduct(null)}
                className="absolute top-4 right-4 text-[#BCAF9F] hover:text-white transition-colors"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>

              {activeModalProduct.image && (
                <div className="aspect-[16/9] relative overflow-hidden rounded-xl mb-4 bg-[#161414]">
                  <Image
                    src={activeModalProduct.image}
                    alt={activeModalProduct.name}
                    fill
                    sizes="480px"
                    className="object-cover object-center"
                  />
                </div>
              )}

              <h3 className="font-serif-title text-2xl text-[#FBFAF4] mb-1">
                {activeModalProduct.name}
              </h3>
              <p className="text-xs text-[#BCAF9F] mb-3 leading-relaxed">{activeModalProduct.description}</p>
              <p className="text-xl font-bold text-[#E8938C] mb-5">
                {formatPrice(activeModalProduct.price)}
              </p>

              {activeModalProduct.sizes && (
                <div className="mb-4">
                  <label className="block text-[11px] font-semibold text-[#FBFAF4] mb-2">
                    Select Size
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {activeModalProduct.sizes.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSelectedSize(s)}
                        className={cn(
                          "px-3 py-1.5 text-xs font-semibold border rounded-xl transition-colors",
                          selectedSize === s
                            ? "border-[#720000] bg-[#720000] text-white"
                            : "border-white/10 text-[#BCAF9F] hover:border-white"
                        )}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeModalProduct.colors && (
                <div className="mb-5">
                  <label className="block text-[11px] font-semibold text-[#FBFAF4] mb-2">
                    Select Color: <span className="text-[#E8938C] normal-case">{selectedColor?.name}</span>
                  </label>
                  <div className="flex gap-2">
                    {activeModalProduct.colors.map((c) => (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => setSelectedColor(c)}
                        title={c.name}
                        className={cn(
                          "w-7 h-7 rounded-full border-2 transition-transform",
                          selectedColor?.name === c.name ? "ring-2 ring-[#720000] scale-110" : "border-gray-300"
                        )}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-4 mb-6">
                <label className="text-[11px] font-semibold text-[#FBFAF4]">
                  Quantity:
                </label>
                <div className="flex items-center border border-white/10 rounded-xl">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="px-3 py-1 text-sm text-[#BCAF9F] hover:bg-gray-100"
                  >
                    -
                  </button>
                  <span className="px-4 py-1 text-sm font-semibold text-[#FBFAF4]">{quantity}</span>
                  <button
                    onClick={() => setQuantity(quantity + 1)}
                    className="px-3 py-1 text-sm text-[#BCAF9F] hover:bg-gray-100"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex gap-3">
                <Button onClick={addToCart} variant="primary" className="flex-1 text-xs">
                  Add to Pre-Order Cart
                </Button>
                <Button onClick={() => setActiveModalProduct(null)} variant="outline" className="text-xs">
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
