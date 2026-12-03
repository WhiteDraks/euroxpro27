// ============================================================
// Merch pre-orders from the public website (euroxpro27 /merch).
// The website has no database of its own, so its order form posts here
// (cross-origin, from the origins below only). An order is kept as a store
// reservation (source "web"), so organizers see it in the app next to
// delegates' reservations, and euroxpro27@gmail.com gets an e-mail.
//
// The catalogue is a copy of the site's lib/products.ts (ids, prices,
// sizes, colours). Prices and names are taken from here, never from the
// browser. Keep the two lists in step when the collection changes.
//
// Settings (Vercel env, all optional):
//   MERCH_NOTIFY_EMAIL  who gets each order, comma-separated
//                       (default euroxpro27@gmail.com, "off" stops it)
//   MERCH_ORIGINS       extra website origins allowed to post orders,
//                       comma-separated (e.g. a custom domain)
// ============================================================

export const MERCH_KVKK_VERSION = "2026-12-03";

const ONE = ["ONE SIZE"];
const TEE = ["XS", "S", "M", "L", "XL", "XXL"];
export const WEB_MERCH = [
    { id: "hoodie-navy", name: "Congress Hoodie", price: 45, sizes: TEE, colors: ["Black", "Burgundy"] },
    { id: "tshirt-white", name: "Graphic T-Shirt", price: 25, sizes: TEE, colors: ["White", "Warm Ivory", "Black"] },
    { id: "tote-bag", name: "Canvas Tote Bag", price: 18, sizes: [], colors: ["Natural Canvas", "Black"] },
    { id: "notebook", name: "Delegate Journal", price: 15, sizes: [], colors: ["Black", "Burgundy"] },
    { id: "pin-set", name: "Antalya Pin Set", price: 12, sizes: [], colors: [] },
    { id: "sticker-pack", name: "Sticker Pack", price: 6, sizes: [], colors: [] },
    { id: "keychain", name: "Antalya Keychain", price: 8, sizes: [], colors: [] },
    { id: "cap-navy", name: "Twill Cap", price: 22, sizes: ONE, colors: ["Black", "Burgundy"] },
];

const OFF_RE = /^(off|0|false|no|none)$/i;
const EMAIL_RE = /^[^\s@<>,;"'()\\]+@[^\s@<>,;"'()\\]+\.[^\s@<>,;"'()\\]{2,}$/;
const DEFAULT_NOTIFY = "euroxpro27@gmail.com";
const MAX_LINES = 12;
const MAX_QTY = 10;

// The live site, its Vercel previews, the Cloudflare mirror, local dev.
const SITE_ORIGINS = ["https://euroxpro27.vercel.app", "https://euroxpro27.pages.dev"];
const PREVIEW_RE = /^https:\/\/euroxpro27-[a-z0-9-]+-kurnaz\.vercel\.app$/;
const LOCAL_RE = /^http:\/\/(localhost|127\.0\.0\.1):\d{2,5}$/;

export function merchOriginAllowed(origin, env = process.env) {
    const o = String(origin || "");
    if (!o)
        return false;
    const extra = String(env.MERCH_ORIGINS || "").split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);
    if (SITE_ORIGINS.includes(o) || extra.includes(o) || PREVIEW_RE.test(o))
        return true;
    return env.NODE_ENV !== "production" && env.VERCEL_ENV !== "production" && LOCAL_RE.test(o);
}

export function merchRecipients(env = process.env) {
    const raw = String(env.MERCH_NOTIFY_EMAIL ?? "").trim();
    if (OFF_RE.test(raw))
        return [];
    return (raw || DEFAULT_NOTIFY).split(",").map((s) => s.trim()).filter((s) => EMAIL_RE.test(s));
}

const clean = (v, max) => String(v ?? "")
    .replace(/[\u0000-\u001F\u007F\u2028\u2029]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
const cleanNote = (v, max) => String(v ?? "")
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);

class OrderError extends Error {
    constructor(code) {
        super(code);
        this.status = 400;
    }
}

// Checks a posted order and returns the reservation fields, or throws a
// 400 with a short code the website turns into a message.
export function cleanOrder(b) {
    if (b.consent !== true)
        throw new OrderError("consent_required");
    const name = clean(b.name, 100);
    const email = clean(b.email, 200).toLowerCase();
    if (name.length < 2)
        throw new OrderError("name_required");
    if (!EMAIL_RE.test(email) || email.length > 200)
        throw new OrderError("email_invalid");
    const merged = new Map();
    for (const x of (Array.isArray(b.items) ? b.items : []).slice(0, MAX_LINES)) {
        const p = WEB_MERCH.find((pp) => pp.id === x?.id);
        if (!p)
            throw new OrderError("bad_item");
        const size = p.sizes.length ? String(x.size || "") : "";
        const color = p.colors.length ? String(x.color || "") : "";
        if ((p.sizes.length && !p.sizes.includes(size)) || (p.colors.length && !p.colors.includes(color)))
            throw new OrderError("bad_item");
        const qty = Math.round(Number(x.qty));
        if (!Number.isFinite(qty) || qty < 1 || qty > MAX_QTY)
            throw new OrderError("bad_qty");
        const key = `${p.id}|${size}|${color}`;
        const prev = merged.get(key);
        if (prev)
            prev.qty = Math.min(MAX_QTY, prev.qty + qty);
        else
            merged.set(key, { id: p.id, name: p.name, size: [size === "ONE SIZE" ? "" : size, color].filter(Boolean).join(" · "), qty, price: p.price });
    }
    const items = [...merged.values()];
    if (!items.length)
        throw new OrderError("empty");
    return {
        name,
        email,
        entity: clean(b.entity, 100),
        country: clean(b.country, 60),
        note: cleanNote(b.note, 500),
        items,
        total: items.reduce((a, x) => a + x.qty * x.price, 0),
    };
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function orderMail(r, appUrl) {
    const lines = r.items.map((i) => `${i.qty} × ${i.name}${i.size ? ` (${i.size})` : ""} · €${i.qty * i.price}`);
    const who = [r.entity, r.country].filter(Boolean).join(" · ");
    const when = new Date(r.at).toLocaleString("en-GB", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" });
    const link = appUrl ? `${appUrl}/store/admin` : "";
    const subject = `Merch pre-order: ${r.name} · €${r.total}`;
    const text = [
        `New merch pre-order from the website (${when}, Antalya time).`,
        "",
        `Name: ${r.name}`,
        `E-mail: ${r.email}`,
        who ? `LC / country: ${who}` : "",
        "",
        ...lines,
        `Estimated total: €${r.total} (nothing paid yet)`,
        r.note ? `\nNote:\n${r.note}` : "",
        "",
        "Reply to this e-mail to answer them directly.",
        link ? `All pre-orders: ${link}` : "",
        `Order id: ${r.id}`,
    ].filter((l) => l !== "").join("\n");
    const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#0c0c0c;max-width:560px">
<p style="margin:0 0 4px;color:#720000;font-weight:700">EUROXPRO'27 merch pre-order</p>
<p style="margin:0 0 16px;color:#555">${esc(when)}, Antalya time</p>
<p style="margin:0"><strong>${esc(r.name)}</strong><br><a href="mailto:${esc(r.email)}">${esc(r.email)}</a>${who ? `<br>${esc(who)}` : ""}</p>
<table style="border-collapse:collapse;margin:16px 0;width:100%">${r.items.map((i) => `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${i.qty} × ${esc(i.name)}${i.size ? ` <span style="color:#555">(${esc(i.size)})</span>` : ""}</td><td style="padding:6px 0;border-bottom:1px solid #eee;text-align:right">€${i.qty * i.price}</td></tr>`).join("")}
<tr><td style="padding:8px 0"><strong>Estimated total</strong> <span style="color:#555">(nothing paid yet)</span></td><td style="padding:8px 0;text-align:right"><strong>€${r.total}</strong></td></tr></table>
${r.note ? `<p style="margin:0 0 16px;white-space:pre-wrap;background:#fbfaf4;border-left:3px solid #720000;padding:8px 12px">${esc(r.note)}</p>` : ""}
<p style="margin:0;color:#555">Reply to this e-mail to answer them directly.${link ? ` <a href="${esc(link)}">All pre-orders in the app</a>.` : ""}</p>
<p style="margin:12px 0 0;color:#999;font-size:12px">Order id ${esc(r.id)}</p></div>`;
    return { subject, text, html };
}
