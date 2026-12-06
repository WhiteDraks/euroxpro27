// ============================================================
// Merch pre-orders from the public website (euroxpro27 /merch).
// The website has no database of its own, so its order form posts here
// (cross-origin, from the origins below only). An order is kept as a store
// reservation (source "web"), so organizers see it in the app next to
// delegates' reservations. The app store sells this same catalogue, and
// every new order or change e-mails euroxpro27@gmail.com one Excel file
// with all orders from both sides (orderSheets, changeMail below).
//
// The catalogue is a copy of the site's lib/products.ts (ids, prices,
// sizes, colours). Prices and names are taken from here (plus the
// organizers' on/off and price changes, liveCatalogue), never from the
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
const BLACK = { name: "Black", hex: "#0C0C0C" };
const BURGUNDY = { name: "Burgundy", hex: "#720000" };
// One catalogue for the website and the app store: same ids, names,
// prices, sizes and colours. `cat` and `art` are for the app's cards.
export const WEB_MERCH = [
    { id: "hoodie-navy", name: "Congress Hoodie", price: 45, cat: "apparel", art: "hoodie", sizes: TEE, colors: [BLACK, BURGUNDY] },
    { id: "tshirt-white", name: "Graphic T-Shirt", price: 25, cat: "apparel", art: "tshirt", sizes: TEE, colors: [{ name: "White", hex: "#FBFAF4" }, { name: "Warm Ivory", hex: "#F7E5D0" }, BLACK] },
    { id: "tote-bag", name: "Canvas Tote Bag", price: 18, cat: "accessories", art: "tote", sizes: [], colors: [{ name: "Natural Canvas", hex: "#F2DCC2" }, { name: "Black", hex: "#1F1C1C" }] },
    { id: "notebook", name: "Delegate Journal", price: 15, cat: "stationery", art: "notebook", sizes: [], colors: [BLACK, BURGUNDY] },
    { id: "pin-set", name: "Antalya Pin Set", price: 12, cat: "accessories", art: "pin", sizes: [], colors: [] },
    { id: "sticker-pack", name: "Sticker Pack", price: 6, cat: "stationery", art: "stickers", sizes: [], colors: [] },
    { id: "keychain", name: "Antalya Keychain", price: 8, cat: "accessories", art: "keychain", sizes: [], colors: [] },
    { id: "cap-navy", name: "Twill Cap", price: 22, cat: "apparel", art: "cap", sizes: ONE, colors: [BLACK, BURGUNDY] },
];

// The live catalogue: the list above with what organizers changed in the
// app (on sale or not, price), kept in Redis as { id: { on, price } }.
export function liveCatalogue(overrides) {
    const o = overrides && typeof overrides === "object" ? overrides : {};
    return WEB_MERCH.map((p) => {
        const x = o[p.id] || {};
        return {
            ...p,
            sizes: [...p.sizes],
            colors: p.colors.map((c) => ({ ...c })),
            color: p.colors[0]?.hex || "#720000",
            on: x.on !== false,
            price: Number.isFinite(x.price) ? x.price : p.price,
        };
    });
}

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

// One order line, the same shape for the website and the app.
export function itemOf(p, size, color, qty) {
    return { id: p.id, name: p.name, size: size === "ONE SIZE" ? "" : size || "", color: color || "", qty, price: p.price };
}
// Older lines (before 2026-12-06) kept the website colour inside `size`
// as "M · Black"; split them so the spreadsheet has a colour column.
export function sizeColor(i) {
    if (i.color !== undefined)
        return { size: i.size || "", color: i.color || "" };
    const parts = String(i.size || "").split(" · ");
    if (parts.length === 2)
        return { size: parts[0], color: parts[1] };
    if (parts.length === 1 && parts[0] && !TEE.includes(parts[0]) && !ONE.includes(parts[0]))
        return { size: "", color: parts[0] };
    return { size: parts[0] || "", color: "" };
}
export const itemLabel = (i) => {
    const { size, color } = sizeColor(i);
    return [size, color].filter(Boolean).join(" · ");
};

class OrderError extends Error {
    constructor(code) {
        super(code);
        this.status = 400;
    }
}

// Checks a posted order and returns the reservation fields, or throws a
// 400 with a short code the website turns into a message.
export function cleanOrder(b, catalogue = liveCatalogue()) {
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
        const p = catalogue.find((pp) => pp.id === x?.id);
        if (!p || !p.on)
            throw new OrderError("bad_item");
        const size = p.sizes.length ? String(x.size || "") : "";
        const color = p.colors.length ? String(x.color || "") : "";
        if ((p.sizes.length && !p.sizes.includes(size)) || (p.colors.length && !p.colors.some((c) => c.name === color)))
            throw new OrderError("bad_item");
        const qty = Math.round(Number(x.qty));
        if (!Number.isFinite(qty) || qty < 1 || qty > MAX_QTY)
            throw new OrderError("bad_qty");
        const key = `${p.id}|${size}|${color}`;
        const prev = merged.get(key);
        if (prev)
            prev.qty = Math.min(MAX_QTY, prev.qty + qty);
        else
            merged.set(key, itemOf(p, size, color, qty));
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

// ------------------------------------------------------------ the shared spreadsheet
// Every pre-order, from the website and from the app, in one .xlsx file:
// "Siparişler" has one row per item line, "Özet" the counts to produce.
const SOURCE = { web: "Web sitesi", app: "Uygulama" };
const STATUS = { reserved: "Ayırtıldı", collected: "Teslim edildi", cancelled: "İptal" };
export const sourceOf = (r) => (r.source === "web" ? "web" : "app");

export function orderSheets(reservations, people = {}) {
    const list = [...reservations].sort((a, b) => a.at - b.at);
    const rows = [];
    for (const r of list) {
        const who = people[r.uid] || {};
        for (const i of r.items) {
            const { size, color } = sizeColor(i);
            rows.push([r.id, r.at, SOURCE[sourceOf(r)], STATUS[r.status] || r.status, r.name || who.name || "", r.email || who.email || "", r.entity || who.entity || "", r.country || who.country || "", i.name, color, size, i.qty, i.price, i.qty * i.price, r.updatedAt || null, r.note || ""]);
        }
    }
    const orders = {
        name: "Siparişler",
        cols: [
            { title: "Sipariş no", width: 16 }, { title: "Tarih (TR)", width: 17, type: "date" }, { title: "Kaynak", width: 12 }, { title: "Durum", width: 14 },
            { title: "Ad Soyad", width: 24 }, { title: "E-posta", width: 30 }, { title: "LC / Entity", width: 20 }, { title: "Ülke", width: 14 },
            { title: "Ürün", width: 22 }, { title: "Renk", width: 14 }, { title: "Beden", width: 8 }, { title: "Adet", width: 7, type: "int" },
            { title: "Birim fiyat", width: 11, type: "eur" }, { title: "Tutar", width: 11, type: "eur" }, { title: "Son değişiklik (TR)", width: 17, type: "date" }, { title: "Not", width: 40 },
        ],
        rows,
    };
    // Production counts: what is still to hand over plus what was handed over.
    const sum = new Map();
    for (const r of list) {
        if (r.status === "cancelled")
            continue;
        for (const i of r.items) {
            const { size, color } = sizeColor(i);
            const k = [i.name, color, size].join("|");
            const e = sum.get(k) || { name: i.name, color, size, open: 0, done: 0, web: 0, app: 0, eur: 0 };
            e[r.status === "collected" ? "done" : "open"] += i.qty;
            e[sourceOf(r)] += i.qty;
            e.eur += i.qty * i.price;
            sum.set(k, e);
        }
    }
    const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", ""];
    const lines = [...sum.values()].sort((a, b) => a.name.localeCompare(b.name) || a.color.localeCompare(b.color) || SIZE_ORDER.indexOf(a.size) - SIZE_ORDER.indexOf(b.size));
    const tot = lines.reduce((a, e) => ({ open: a.open + e.open, done: a.done + e.done, web: a.web + e.web, app: a.app + e.app, eur: a.eur + e.eur }), { open: 0, done: 0, web: 0, app: 0, eur: 0 });
    const live = list.filter((r) => r.status !== "cancelled");
    const summary = {
        name: "Özet",
        cols: [
            { title: "Ürün", width: 22 }, { title: "Renk", width: 14 }, { title: "Beden", width: 8 }, { title: "Bekleyen adet", width: 13, type: "int" },
            { title: "Teslim edilen", width: 13, type: "int" }, { title: "Toplam adet", width: 12, type: "int" }, { title: "Web sitesinden", width: 14, type: "int" },
            { title: "Uygulamadan", width: 12, type: "int" }, { title: "Tutar", width: 12, type: "eur" },
        ],
        rows: [
            ...lines.map((e) => [e.name, e.color, e.size, e.open, e.done, e.open + e.done, e.web, e.app, e.eur]),
            [],
            ["TOPLAM", "", "", tot.open, tot.done, tot.open + tot.done, tot.web, tot.app, tot.eur],
            [`Aktif sipariş: ${live.length} (web ${live.filter((r) => sourceOf(r) === "web").length}, uygulama ${live.filter((r) => sourceOf(r) === "app").length}) · iptal: ${list.length - live.length}`],
            [`Güncellendi: ${new Date().toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "long", timeStyle: "short" })} (TR)`],
        ],
        boldRows: [lines.length + 1],
    };
    return [orders, summary];
}

export const sheetFileName = (at = Date.now()) => `euroxpro27-merch-siparisler-${new Date(at + 3 * 3600e3).toISOString().slice(0, 16).replace("T", "-").replace(":", "")}.xlsx`;

// ------------------------------------------------------------ change e-mail
// One e-mail per change (new order, item removed, cancelled, handed over),
// with the whole spreadsheet attached, so the newest attachment is always
// the full list.
const CHANGE = {
    new: "Yeni ön sipariş",
    removed: "Siparişten ürün çıkarıldı",
    cancelled: "Sipariş iptal edildi",
    collected: "Sipariş teslim edildi",
    reopened: "Teslim geri alındı",
};
export function changeMail({ change, r, removed, all, appUrl, by }) {
    const title = CHANGE[change] || "Sipariş güncellendi";
    const src = SOURCE[sourceOf(r)];
    const lines = (change === "removed" && removed ? [removed] : r.items).map((i) => {
        const l = itemLabel(i);
        return `${i.qty} × ${i.name}${l ? ` (${l})` : ""} · €${i.qty * i.price}`;
    });
    const who = [r.entity, r.country].filter(Boolean).join(" · ");
    const when = new Date(r.updatedAt || r.at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" });
    const live = all.filter((x) => x.status !== "cancelled");
    const open = all.filter((x) => x.status === "reserved");
    const openEur = open.reduce((a, x) => a + x.total, 0);
    const openQty = open.reduce((a, x) => a + x.items.reduce((b, i) => b + i.qty, 0), 0);
    const link = appUrl ? `${appUrl}/store/admin` : "";
    const subject = `${title}: ${r.name || "?"} (${src})${change === "new" ? ` · €${r.total}` : ""}`;
    const stats = `Aktif sipariş: ${live.length} · Teslim bekleyen: ${openQty} ürün, €${openEur}`;
    const text = [
        `${title} (${src}, ${when} TR).`,
        "",
        `Ad: ${r.name || ""}`,
        r.email ? `E-posta: ${r.email}` : "",
        who ? `LC / ülke: ${who}` : "",
        by ? `Değiştiren: ${by}` : "",
        "",
        change === "removed" ? "Çıkarılan:" : "",
        ...lines,
        change === "removed" ? `Siparişin yeni tutarı: €${r.total}` : `Tutar: €${r.total} (henüz ödenmedi)`,
        r.note ? `\nNot:\n${r.note}` : "",
        "",
        stats,
        "Tüm siparişler (web sitesi + uygulama) ekteki Excel dosyasında.",
        link ? `Uygulamada: ${link}` : "",
        `Sipariş no: ${r.id}`,
    ].filter((l) => l !== "").join("\n");
    const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#0c0c0c;max-width:560px">
<p style="margin:0 0 4px;color:#720000;font-weight:700">EUROXPRO'27 merch · ${esc(title)}</p>
<p style="margin:0 0 16px;color:#555">${esc(src)} · ${esc(when)} (TR)</p>
<p style="margin:0"><strong>${esc(r.name || "")}</strong>${r.email ? `<br><a href="mailto:${esc(r.email)}">${esc(r.email)}</a>` : ""}${who ? `<br>${esc(who)}` : ""}${by ? `<br><span style="color:#555">Değiştiren: ${esc(by)}</span>` : ""}</p>
${change === "removed" ? `<p style="margin:16px 0 0;color:#555">Çıkarılan:</p>` : ""}
<table style="border-collapse:collapse;margin:${change === "removed" ? "4px" : "16px"} 0 16px;width:100%">${(change === "removed" && removed ? [removed] : r.items).map((i) => { const l = itemLabel(i); return `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${i.qty} × ${esc(i.name)}${l ? ` <span style="color:#555">(${esc(l)})</span>` : ""}</td><td style="padding:6px 0;border-bottom:1px solid #eee;text-align:right">€${i.qty * i.price}</td></tr>`; }).join("")}
<tr><td style="padding:8px 0"><strong>${change === "removed" ? "Siparişin yeni tutarı" : "Tutar"}</strong>${change === "removed" ? "" : ` <span style="color:#555">(henüz ödenmedi)</span>`}</td><td style="padding:8px 0;text-align:right"><strong>€${r.total}</strong></td></tr></table>
${r.note ? `<p style="margin:0 0 16px;white-space:pre-wrap;background:#fbfaf4;border-left:3px solid #720000;padding:8px 12px">${esc(r.note)}</p>` : ""}
<p style="margin:0 0 8px;background:#f7e5d0;border-radius:10px;padding:10px 12px">${esc(stats)}<br><strong>Tüm siparişler (web sitesi + uygulama) ekteki Excel dosyasında.</strong></p>
<p style="margin:0;color:#555">${r.email ? "Bu e-postayı yanıtlarsan doğrudan sipariş verene gider. " : ""}${link ? `<a href="${esc(link)}">Uygulamada tüm siparişler</a>.` : ""}</p>
<p style="margin:12px 0 0;color:#999;font-size:12px">Sipariş no ${esc(r.id)}</p></div>`;
    return { subject, text, html };
}
