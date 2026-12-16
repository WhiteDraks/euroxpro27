// EUROXPRO'27 delegate app. Plain JavaScript modules, no framework.
import { t, setLang, getLang, detectLang, LANGS, locale, dataText } from "./i18n.js";
import { PLACES, CENTER } from "./places.js";
import { COUNTRIES, countryOf, flag } from "./countries.js";
// The 3D plenary hall and the avatar drawings (~150 KB) load only when the
// Plenary screen opens; see loadHall(). The service worker still saves them
// on install, so the hall also opens offline.
let createHall3D, SEATS, LOOK_OPTIONS, SWATCH_ORDER, lookFor, normalize, randomLook, drawPreview, drawThumb;
let hallLoad = null;
function loadHall() {
  hallLoad ||= Promise.all([import("./plenary3d.js"), import("./avatar.js")]).then(([p, a]) => {
    ({ createHall3D, SEATS } = p);
    ({ LOOK_OPTIONS, SWATCH_ORDER, lookFor, normalize, randomLook, drawPreview, drawThumb } = a);
  });
  hallLoad.catch(() => (hallLoad = null));
  return hallLoad;
}
import { makeAdmin, at as adminText, SHIELD_ICON } from "./admin.js";
import { KVKK_VERSION, kvkkText } from "./kvkk.js";
import { makeSecurity, st } from "./secure.js";
import { makeCard, ct } from "./card.js";
import { makeTransfer, tt, BUS_ICON } from "./transfer.js";
import { makeRoster } from "./roster.js";

const root = document.getElementById("app");
// Set to e.g. "/app" if the app is ever served from a sub-folder.
const BASE = "";
const withBase = (path) => (!BASE || path.startsWith(BASE + "/") || path === BASE ? path : BASE + path);
const here = () => (BASE && location.pathname.startsWith(BASE) ? location.pathname.slice(BASE.length) : location.pathname) || "/";
const state = {
  user: null,
  agenda: null,
  conversations: null,
  unread: 0,
  installPrompt: null,
  announcements: null,
  plan: null, // ids of the sessions in "my programme"
};
let cleanup = null; // teardown of the current view (timers, map, listeners)

// ------------------------------------------------------------------ DOM

function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "html") el.innerHTML = v; // only used with the icon constants below
    else if (k === "href" && attrs["data-link"] != null) el.setAttribute("href", withBase(v));
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

// SF Symbols-like outline icons (static strings, never user data).
const ICON = {
  agenda:
    '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path d="M9 4.5 3.5 6.8v13l5.5-2.3 6 2.3 5.5-2.3v-13L15 6.8z"/><path d="M9 4.5v13M15 6.8v13"/></svg>',
  messages:
    '<svg viewBox="0 0 24 24"><path d="M12 4c4.97 0 9 3.36 9 7.5S16.97 19 12 19c-1.1 0-2.15-.16-3.12-.46L4.5 20l1.2-3.6C4.03 15.06 3 13.36 3 11.5 3 7.36 7.03 4 12 4z"/></svg>',
  profile:
    '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 20c.9-3.6 3.9-5.5 7.5-5.5s6.6 1.9 7.5 5.5"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 4.5 7.5 12l7.5 7.5"/></svg>',
  chevron: '<svg viewBox="0 0 24 24"><path d="m9.5 6 6 6-6 6"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z"/><path d="M9 8.5h6M9 12h6M9 15.5h3.5"/></svg>',
  compose:
    '<svg viewBox="0 0 24 24"><path d="M19.5 13v5.5a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2H11"/><path d="m17.5 3.5 3 3L12 15l-4 1 1-4z"/></svg>',
  send: '<svg viewBox="0 0 24 24"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg>',
  telegram: '<svg viewBox="0 0 24 24"><path d="M21.5 3.5 2.8 10.7c-.8.3-.8 1.4 0 1.7l4.7 1.6 1.8 5.6c.2.7 1.1.9 1.6.4l2.6-2.5 4.9 3.6c.6.4 1.4.1 1.6-.6l3-15.6c.1-.9-.7-1.6-1.5-1.4Z"/><path d="m7.5 14 10-7-7.5 8.3"/></svg>',
  locate: '<svg viewBox="0 0 24 24"><path d="M20.5 3.5 3.5 10.6l7.1 2.8 2.8 7.1z"/></svg>',
  hand: '<svg viewBox="0 0 24 24"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0v3.5c0 3.6-2.4 6.5-6 6.5-2.3 0-3.7-1-5-2.8L4.6 14a1.5 1.5 0 0 1 2.4-1.8L9 14.5"/></svg>',
  globe:
    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.4 3.5 5.3 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.3-3.5-8.5S9.6 5.9 12 3.5z"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>',
  people:
    '<svg viewBox="0 0 24 24"><circle cx="9" cy="9" r="3.3"/><path d="M3 19c.7-3 3-4.6 6-4.6s5.3 1.6 6 4.6"/><circle cx="17" cy="8" r="2.6"/><path d="M16.5 13.2c2.4.1 4.1 1.5 4.6 4"/></svg>',
  shirt: '<svg viewBox="0 0 24 24"><path d="M8.5 3.5 4 6l1.8 4 2-1V20.5h8.4V9l2 1L20 6l-4.5-2.5c-.5 1.5-1.9 2.5-3.5 2.5S9 5 8.5 3.5z"/></svg>',
  plenary:
    '<svg viewBox="0 0 24 24"><path d="M3.5 9 12 4l8.5 5M5 9v8.5M9.7 9v8.5M14.3 9v8.5M19 9v8.5M3.5 20h17"/></svg>',
  meet: '<svg viewBox="0 0 24 24"><rect x="5.5" y="3.5" width="13" height="17" rx="2.5"/><path d="M12 15.2s-3.2-2-3.2-4.1a1.8 1.8 0 0 1 3.2-1.1 1.8 1.8 0 0 1 3.2 1.1c0 2.1-3.2 4.1-3.2 4.1z"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/></svg>',
  xmark: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5v10h13v-10M10 19.5v-5h4v5"/></svg>',
  megaphone: '<svg viewBox="0 0 24 24"><path d="M4 10v4h3l7 4.5v-13L7 10z"/><path d="M17.5 9a4 4 0 0 1 0 6"/></svg>',
  inbox: '<svg viewBox="0 0 24 24"><path d="M3.5 13.5 6 5.5h12l2.5 8v5h-17z"/><path d="M3.5 13.5H9a3 3 0 0 0 6 0h5.5"/></svg>',
  team: '<svg viewBox="0 0 24 24"><path d="M4.6 9.3c2.4-1.3 4.6-2.5 7.2-3.6 2.6.7 5 1.5 7.6 2.6-2.3 1.4-4.6 2.6-7 3.9-2.7-.9-5.2-1.8-7.8-2.9z"/><path d="M4.6 9.3c-.1 2.3 0 4.5.2 6.7 2.5 1.2 5 2.3 7.6 3.3m0-7.1c.1 2.4 0 4.8 0 7.1 2.4-1.3 4.7-2.6 7-4 0-2.3 0-4.5-.1-6.8"/><path d="M9.2 9h.01M12.4 8.4h.01M14.9 9.6h.01M18.6 4.6h.01M20.2 3.2h.01"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 15V3.5M8 7.5l4-4 4 4M7 11H5.5v9.5h13V11H17"/></svg>',
  qr: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  tv: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 20.5h8"/></svg>',
  trophy: '<svg viewBox="0 0 24 24"><path d="M7.5 4h9v5a4.5 4.5 0 0 1-9 0zM7.5 6H4.5a3 3 0 0 0 3 4M16.5 6h3a3 3 0 0 1-3 4M12 13.5V17M8.5 20.5h7M9.5 17h5v3.5h-5z"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  bus: BUS_ICON,
  bag: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12.5H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>',
  download: '<svg viewBox="0 0 24 24"><path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/></svg>',
  compass: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24"><path d="M12 3.5c.6 4.2 2.3 5.9 6.5 6.5-4.2.6-5.9 2.3-6.5 6.5-.6-4.2-2.3-5.9-6.5-6.5 4.2-.6 5.9-2.3 6.5-6.5zM18.5 15.5c.3 1.8 1 2.5 2.8 2.8-1.8.3-2.5 1-2.8 2.8-.3-1.8-1-2.5-2.8-2.8 1.8-.3 2.5-1 2.8-2.8z"/></svg>',
  shield: SHIELD_ICON,
  star: '<svg viewBox="0 0 24 24"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>',
  starFill: '<svg viewBox="0 0 24 24" class="filled"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>',
  scan: '<svg viewBox="0 0 24 24"><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M4 12h16"/></svg>',
  phone: '<svg viewBox="0 0 24 24"><path d="M6.6 3.5h2.6l1.4 4-2 1.4a12 12 0 0 0 6.5 6.5l1.4-2 4 1.4v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/></svg>',
  mail: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4.5 7 7.5 6 7.5-6"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
  card: '<svg viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><circle cx="8.5" cy="11" r="2"/><path d="M5.8 15.6a3 3 0 0 1 5.4 0M14 10h4M14 13.5h3"/></svg>',
  cloudOff:
    '<svg viewBox="0 0 24 24"><path d="M7.5 18.5H17a4 4 0 0 0 .9-7.9A6 6 0 0 0 7 8.6"/><path d="M5.6 10.4A4 4 0 0 0 7 18.5"/><path d="m3.5 3.5 17 17"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>',
};
const icon = (name, cls = "") => h("span", { class: "icon " + cls, "aria-hidden": "true", html: ICON[name] });

function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
}

// Person avatar: their own photo, otherwise a person silhouette on a colour
// picked from their id so the same person always looks the same.
const AVATAR_TONES = ["tone-0", "tone-1", "tone-2", "tone-3", "tone-4"];
const PERSON_SVG = '<svg viewBox="0 0 24 24" class="person-svg"><circle cx="12" cy="8.2" r="4.4"/><path d="M3.6 22.5c.5-5.1 3.9-8.3 8.4-8.3s7.9 3.2 8.4 8.3z"/></svg>';
function toneOf(p) {
  let hash = 0;
  for (const ch of p.id || p.name || "") hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}
function avatar(person, cls = "") {
  const p = typeof person === "string" ? { name: person } : person || {};
  if (p.photo) return h("span", { class: `avatar has-photo ${cls}`, "aria-hidden": "true" }, h("img", { src: p.photo, alt: "", loading: "lazy", decoding: "async" }));
  return h("span", { class: `avatar figure ${toneOf(p)} ${cls}`, "aria-hidden": "true", html: PERSON_SVG });
}
// Small standing person for the plenary hall; the head is their photo if they have one.
function figure(p) {
  return h(
    "span",
    { class: `fig ${toneOf(p)}`, "aria-hidden": "true" },
    h("span", { class: "fig-head" }, p.photo ? h("img", { src: p.photo, alt: "", loading: "lazy", decoding: "async" }) : null),
    h("span", { class: "fig-arm l" }),
    h("span", { class: "fig-arm r" }),
    h("span", { class: "fig-body" }),
    h("span", { class: "fig-leg l" }),
    h("span", { class: "fig-leg r" })
  );
}

let toastTimer;
function toast(msg) {
  let el = document.querySelector(".toast");
  if (!el) {
    el = h("div", { class: "toast", role: "status" });
    document.body.append(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

// ------------------------------------------------------------------ API

// Short-lived copies of lists that are the same for a while (the
// directory, the team, the quest board...). Moving between tabs then reuses
// what the phone already has instead of asking the server again. Any change
// the person makes (POST, PATCH) drops every copy, and the live poll drops
// the ones it hears have changed. Kept in memory only, never on disk.
const GET_COPY_MS = {
  "/api/people": 60000,
  "/api/team": 60000,
  "/api/agenda": 30000,
  "/api/meet/matches": 30000,
  "/api/contacts": 30000,
  "/api/quest": 20000,
  "/api/approvals": 30000,
  "/api/store": 20000,
  "/api/world": 60000,
  "/api/recap": 60000,
  "/api/transfers": 15000,
  "/api/requests": 15000,
};
const getCopies = new Map();
function dropCopies(...paths) {
  if (!paths.length) getCopies.clear();
  for (const p of paths) getCopies.delete(p);
}
// After a change the server is asked for data made after it (?v=), so a
// shared copy on the server from before the change is not used. Only for
// changes to shared data (the programme, announcements), so chatting
// doesn't make every later read skip the server's copies.
let freshV = 0;
const markFresh = (at) => (freshV = Math.max(freshV, Number(at) || Date.now()));
// The person's own account changed (profile, password, blocks...).
let ownChangeAt = 0;
const OWN_CHANGE = /^\/api\/(me|auth\/|push\/|card|people\/[^/]+\/block|transfers\/flight)/;
const SHARED_CHANGE = /^\/api\/(agenda|announcements)/;
const withFresh = (path) => (freshV && Date.now() - freshV < 120000 ? path + (path.includes("?") ? "&" : "?") + "v=" + freshV : path);

async function api(method, path, body) {
  const ttl = method === "GET" ? GET_COPY_MS[path] : 0;
  if (ttl) {
    const hit = getCopies.get(path);
    if (hit && Date.now() - hit.at < ttl) return hit.p.then((d) => structuredClone(d));
    const p = apiFetch(method, path, body);
    const entry = { at: Date.now(), p };
    getCopies.set(path, entry);
    p.catch(() => getCopies.get(path) === entry && getCopies.delete(path));
    return p.then((d) => structuredClone(d));
  }
  if (method !== "GET") {
    dropCopies();
    if (SHARED_CHANGE.test(path)) markFresh();
    if (OWN_CHANGE.test(path)) ownChangeAt = Date.now();
  }
  return apiFetch(method, path, body);
}

async function apiFetch(method, path, body) {
  let res;
  const headers = body ? { "content-type": "application/json" } : {};
  // For a few seconds after the person's own change, reads skip the
  // server's shared copy of their account, so they see it at once.
  if (method === "GET" && Date.now() - ownChangeAt < 5000) headers["x-fresh"] = "1";
  try {
    res = await fetch(path, {
      method,
      credentials: "same-origin",
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    netState(false);
    throw Object.assign(new Error("network"), { code: "network" });
  }
  netState(true);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "generic"), { code: data.error || "generic", status: res.status, wait: data.wait });
  return data;
}

// ------------------------------------------------------------------ offline copies
// The programme, the delegate's own QR card and their own bus are kept on the
// phone, so they still open with no internet (crowded venue Wi-Fi, roaming
// off on landing). Copies live in localStorage under the account's id and are
// wiped on sign-out; API answers never go into the service worker's cache.
const OFF = "off:";
const offKey = (key) => `${OFF}${state.user?.id || "-"}:${key}`;
function offSave(key, data) {
  if (!state.user?.id) return;
  try {
    localStorage.setItem(offKey(key), JSON.stringify({ at: Date.now(), data }));
  } catch {}
}
function offRead(key) {
  try {
    const v = JSON.parse(localStorage.getItem(offKey(key)));
    return v && v.data != null ? v : null;
  } catch {
    return null;
  }
}
// Everything this account left on the phone: offline copies, the saved
// profile, starred sessions, and any cache that is not the app's own files.
async function clearDeviceData() {
  try {
    for (const k of Object.keys(localStorage)) if (/^(off:|agenda:|plan:|user$|pushNudge$)/.test(k)) localStorage.removeItem(k);
    sessionStorage.clear();
  } catch {}
  try {
    if (window.caches) for (const k of await caches.keys()) if (!/^app-(shell|tiles)-/.test(k)) await caches.delete(k);
  } catch {}
}
// "14:05", or "3 Dec 14:05" when it was not today.
function fmtStamp(ms) {
  const d = new Date(ms);
  const time = d.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString(locale(), { day: "numeric", month: "short" })} ${time}`;
}
const savedStamp = (at) => h("p", { class: "saved-stamp", role: "status" }, icon("cloudOff", "saved-stamp-ic"), t("savedCopy", { t: fmtStamp(at) }));

// navigator.onLine says "online" on Wi-Fi with no internet behind it, so the
// banner also follows whether the last request reached the server.
let lastOkWrite = 0;
function netState(ok) {
  const was = state.netDown;
  state.netDown = !ok;
  if (ok && Date.now() - lastOkWrite > 30000) {
    lastOkWrite = Date.now();
    offSave("sync", lastOkWrite);
  }
  if (was !== state.netDown) offlineBanner();
}

const errText = (e) => {
  const k = "err_" + (e.code || "generic");
  const s = t(k);
  return s === k ? st(k, { s: e.wait || 60 }) || adminText(k) || ct(k) || t("err_generic") : s;
};

// ------------------------------------------------------------------ time
// The congress runs on Türkiye time (UTC+3 all year, no DST).

const TZ_OFFSET = 3 * 3600 * 1000;
function nowMs() {
  const sim = sessionStorage.getItem("simNow");
  return sim ? Number(sim) + (performance.now() - Number(sessionStorage.getItem("simAt") || 0)) : Date.now();
}
(() => {
  // Testing aid: ?now=2027-04-01T10:30 pretends it is that Antalya time.
  const p = new URLSearchParams(location.search).get("now");
  if (p === "off") sessionStorage.removeItem("simNow");
  else if (p) {
    const ms = Date.parse(p + "+03:00");
    if (!Number.isNaN(ms)) {
      sessionStorage.setItem("simNow", ms);
      sessionStorage.setItem("simAt", performance.now());
    }
  }
})();

function sessionTimes(day, s) {
  const [y, mo, d] = day.date.split("-").map(Number);
  const at = (hm) => {
    const [hh, mm] = hm.split(":").map(Number);
    return Date.UTC(y, mo - 1, d, hh, mm) - TZ_OFFSET;
  };
  let start = at(s.start);
  let end = at(s.end);
  if (end <= start) end += 864e5; // runs past midnight
  return { start, end };
}

function dayKeyNow() {
  return new Date(nowMs() + TZ_OFFSET).toISOString().slice(0, 10);
}

function fmtDuration(ms) {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return t("minutes", { n: min });
  const hrs = Math.floor(min / 60);
  const rest = min % 60;
  if (hrs >= 24) return t("days", { n: Math.floor(hrs / 24) });
  return rest ? `${t("hours", { n: hrs })} ${t("minutes", { n: rest })}` : t("hours", { n: hrs });
}

function fmtDay(iso, opts = { weekday: "short", day: "numeric" }) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat(locale(), { ...opts, timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

function fmtClock(ms) {
  return new Intl.DateTimeFormat(locale(), { hour: "2-digit", minute: "2-digit" }).format(new Date(ms));
}

function fmtMsgDay(ms) {
  const d = new Date(ms);
  const today = new Date();
  const y = new Date(Date.now() - 864e5);
  const same = (a, b) => a.toDateString() === b.toDateString();
  if (same(d, today)) return t("today");
  if (same(d, y)) return t("yesterday");
  return new Intl.DateTimeFormat(locale(), { day: "numeric", month: "long" }).format(d);
}

// ------------------------------------------------------------------ router

const ROUTES = [
  { path: "/welcome", view: viewWelcome, guest: true },
  { path: "/login", view: viewLogin, guest: true },
  { path: "/register", view: viewRegister, guest: true },
  { path: "/forgot", view: viewForgot, guest: true },
  { path: "/reset", view: viewReset, guest: true, open: true },
  { path: "/home", view: viewHome, tab: "home" },
  { path: "/agenda", view: viewAgenda, tab: "agenda" },
  { path: "/agenda/:id", view: viewSession, tab: "agenda" },
  { path: "/map", view: viewMap, tab: "agenda" },
  { path: "/plenary", view: viewPlenary, tab: "home" },
  { path: "/meet", view: viewMeet, tab: "meet" },
  { path: "/messages", view: viewConversations, tab: "messages" },
  { path: "/messages/new", view: viewPeople, tab: "messages" },
  { path: "/messages/:id", view: viewChat, tab: "messages", hideTabs: true },
  { path: "/profile", view: viewProfile, tab: "profile" },
  { path: "/people", view: viewDirectory, tab: "home" },
  { path: "/team", view: viewTeam, tab: "home" },
  { path: "/team/edit", view: viewTeamEdit, tab: "home" },
  { path: "/info", view: viewInfo, tab: "home" },
  { path: "/requests", view: viewRequests, tab: "home" },
  { path: "/quest", view: viewQuest, tab: "home" },
  { path: "/quest/admin", view: viewQuestAdmin, tab: "home" },
  { path: "/q/:code", view: viewQuestCode, tab: "home" },
  { path: "/approvals", view: viewApprovals, tab: "home" },
  { path: "/approvals/live", view: viewApprovalsLive, hideTabs: true },
  { path: "/approvals/edit", view: viewApprovalsEdit, tab: "home" },
  { path: "/store", view: viewStore, tab: "home" },
  { path: "/store/mine", view: viewStoreMine, tab: "home" },
  { path: "/store/admin", view: viewStoreAdmin, tab: "home" },
  { path: "/connections", view: viewConnections, tab: "home" },
  { path: "/world", view: viewConnections, tab: "home" }, // older link, same page
  { path: "/recap", view: viewRecap, tab: "home" },
  { path: "/card", view: (s) => CARD.viewCard(s), tab: "home" },
  { path: "/contacts", view: (s) => CARD.viewContacts(s), tab: "home" },
  { path: "/c/:token", view: (s, p) => CARD.viewCardLink(s, p), tab: "home" },
  { path: "/transfer", view: (s) => TRANSFER.viewTransfer(s), tab: "home" },
  { path: "/transfer/admin", view: (s) => TRANSFER.viewTransferAdmin(s), tab: "home" },
  { path: "/admin", view: (s) => ADMIN.panel(s), tab: "home" },
  { path: "/admin/users", view: (s) => ADMIN.users(s), tab: "home" },
  { path: "/admin/users/:id", view: (s, p) => ADMIN.user(s, p), tab: "home" },
  { path: "/admin/chat", view: (s) => ADMIN.chat(s), tab: "home" },
  { path: "/admin/reports", view: (s) => ADMIN.reports(s), tab: "home" },
  { path: "/admin/health", view: (s) => ADMIN.health(s), tab: "home" },
  { path: "/admin/roster", view: (s) => ROSTER.screen(s), tab: "home" },
];
// Signed in but not let in (yet): waiting for approval, suspended or rejected.
const approved = (u) => !u || !u.status || u.status === "active";
const ready = (u) => approved(u);

function match(pathname) {
  for (const r of ROUTES) {
    const keys = [];
    const re = new RegExp("^" + r.path.replace(/:(\w+)/g, (_, k) => (keys.push(k), "([^/]+)")) + "/?$");
    const m = pathname.match(re);
    if (m) return { route: r, params: Object.fromEntries(keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) };
  }
  return null;
}

// Screen changes slide like a native app: deeper pages push in from the
// right, Back slides them out, tab switches cross-fade. Browsers without
// View Transitions (or with reduced motion) just swap the screen at once.
function navKind(path, hint) {
  if (hint) return hint;
  const from = match(here())?.route;
  const to = match(path.split("?")[0])?.route;
  if (!from || !to) return "fade";
  const tabRoot = (r) => ["/home", "/agenda", "/meet", "/messages", "/profile"].includes(r.path);
  if (tabRoot(to) && from.tab !== to.tab) return "tab";
  if (from.tab && from.tab === to.tab && tabRoot(to)) return "pop";
  return "push";
}
function transition(kind, update) {
  if (!document.startViewTransition || reduceMotion() || document.hidden) return update();
  document.documentElement.dataset.nav = kind;
  try {
    const vt = document.startViewTransition(update);
    vt.finished.finally(() => delete document.documentElement.dataset.nav);
  } catch {
    update();
  }
}

function go(path, { replace = false, kind } = {}) {
  const full = withBase(path);
  if (full === location.pathname) return render();
  const k = replace ? null : navKind(path, kind);
  const swap = () => {
    history[replace ? "replaceState" : "pushState"]({}, "", full);
    render();
  };
  if (k) transition(k, swap);
  else swap();
}

document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-link]");
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  if (a.classList.contains("tab") && !a.classList.contains("active")) haptic();
  go(a.getAttribute("href"), { kind: a.classList.contains("nav-back") ? "pop" : undefined });
});
window.addEventListener("popstate", () => transition("pop", render));

// A light tap on phones that support it (Android); silent elsewhere.
function haptic(ms = 8) {
  try {
    navigator.vibrate?.(ms);
  } catch {}
}

function render() {
  if (cleanup) cleanup();
  cleanup = null;
  const found = match(here());
  if (!found) return go(state.user ? "/home" : "/welcome", { replace: true });
  const { route, params } = found;
  if (route.guest && state.user && !route.open) return go("/home", { replace: true });
  if (!route.guest && !state.user) {
    if (route.path === "/q/:code") sessionStorage.setItem("questCode", params.code);
    if (route.path === "/c/:token") sessionStorage.setItem("cardToken", params.token);
    return go("/welcome", { replace: true });
  }
  if (!route.guest && !approved(state.user)) {
    const wait = h("main", { class: "screen no-tabs" });
    root.replaceChildren(wait);
    root.dataset.view = "/waiting";
    cleanup = ADMIN.waiting(wait) || null;
    return;
  }

  const screen = h("main", { class: "screen" + (route.hideTabs ? " no-tabs" : "") });
  const parts = [screen];
  if (route.tab && !route.hideTabs) parts.push(tabBar(route.tab));
  root.replaceChildren(...parts);
  root.dataset.view = route.path;
  const result = route.view(screen, params);
  if (typeof result === "function") cleanup = result;
  window.scrollTo(0, 0);
}

let lastTab = null;
function tabBar(active) {
  const changed = lastTab !== null && lastTab !== active;
  lastTab = active;
  const tabs = [
    ["home", "/home", "tabHome"],
    ["agenda", "/agenda", "tabAgenda"],
    ["meet", "/meet", "tabMeet"],
    ["messages", "/messages", "tabMessages"],
    ["profile", "/profile", "tabProfile"],
  ];
  return h(
    "nav",
    { class: "tabbar", "aria-label": "EUROXPRO'27" },
    tabs.map(([name, href, label]) =>
      h(
        "a",
        { href, "data-link": true, class: "tab" + (name === active ? " active" + (changed ? " pop" : "") : ""), "aria-current": name === active ? "page" : null },
        h("span", { class: "tab-icon" }, icon(name), name === "messages" ? h("span", { class: "badge", id: "unread-badge", hidden: !state.unread }, state.unread > 99 ? "99+" : state.unread) : null),
        h("span", { class: "tab-label" }, t(label))
      )
    )
  );
}

function updateBadge() {
  const b = document.getElementById("unread-badge");
  if (!b) return;
  b.hidden = !state.unread;
  b.textContent = state.unread > 99 ? "99+" : state.unread;
}

function navBar({ title, back, action }) {
  return h(
    "header",
    { class: "navbar" },
    back
      ? h("a", { href: back, "data-link": true, class: "nav-back", "aria-label": t("back") }, icon("back"), h("span", {}, t("back")))
      : h("span"),
    h("h1", { class: "nav-title" }, title),
    action || h("span")
  );
}

function largeTitle(title, action) {
  return h("header", { class: "large-title" }, h("h1", {}, title), action || null);
}

function segmented(options, value, onChange, label) {
  const wrap = h("div", { class: "segmented", role: "radiogroup", "aria-label": label || "" });
  for (const [val, text] of options) {
    const btn = h(
      "button",
      {
        type: "button",
        role: "radio",
        "aria-checked": String(val === value),
        class: val === value ? "on" : "",
        onclick: () => {
          for (const b of wrap.children) {
            b.classList.toggle("on", b === btn);
            b.setAttribute("aria-checked", String(b === btn));
          }
          onChange(val);
        },
      },
      text
    );
    wrap.append(btn);
  }
  return wrap;
}

// ------------------------------------------------------------------ auth views

function langSwitch(onChange) {
  return segmented(
    LANGS.map((l) => [l.code, l.short]),
    getLang(),
    (code) => {
      setLang(code);
      onChange();
    },
    t("language")
  );
}

// Brand-kit lockup. Default is the cream version for dark/photo areas;
// { auto: true } follows the light/dark appearance (for cards).
function wordmark(opts = {}) {
  const img = (cls, src) => h("img", { class: cls, src, alt: "", width: 900, height: 277, decoding: "async" });
  return h("div", { class: "wordmark" + (opts.auto ? " auto" : ""), role: "img", "aria-label": "EUROXPRO Türkiye 2027" },
    img("wm-on-dark", "/brand/logo-on-dark.webp"),
    opts.auto ? img("wm-on-light", "/brand/logo-on-light.webp") : null);
}

// Kaleiçi harbour on the sign-in screen (the home screen has the tile art).
const WELCOME_IMG = "https://images.unsplash.com/photo-1654162115137-4f083a2ac627?auto=format&fit=crop&w=1200&q=70";

function viewWelcome(screen) {
  screen.classList.add("welcome");
  screen.append(
    h("img", { class: "welcome-img", src: WELCOME_IMG, alt: "", decoding: "async", fetchpriority: "high" }),
    h("div", { class: "welcome-shade" }),
    h("div", { class: "welcome-top" }, langSwitch(render)),
    h(
      "div",
      { class: "welcome-body" },
      wordmark(),
      h("p", { class: "welcome-tagline" }, t("tagline")),
      h("p", { class: "welcome-dates" }, t("dates"))
    ),
    h(
      "div",
      { class: "welcome-actions" },
      h("a", { href: "/register", "data-link": true, class: "btn btn-filled" }, t("signup")),
      h("a", { href: "/login", "data-link": true, class: "btn btn-plain" }, t("login"))
    )
  );
}

function field({ label, name, type = "text", autocomplete, hint, value = "", required = true, maxlength, placeholder }) {
  const input = h("input", { id: "f-" + name, name, type, autocomplete, required, maxlength, placeholder, value, spellcheck: type === "text" ? null : "false", autocapitalize: type === "email" || type === "password" ? "off" : null });
  const row = h("label", { class: "field", for: "f-" + name }, h("span", { class: "field-label" }, label), input);
  if (type === "password") {
    const toggle = h("button", { type: "button", class: "field-toggle", onclick: () => {
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      toggle.textContent = show ? t("hide") : t("show");
    } }, t("show"));
    row.append(toggle);
  }
  return { row, input, hint };
}

function authForm(screen, { title, fields, submitLabel, footer, extra = null, onSubmit }) {
  const error = h("p", { class: "form-error", role: "alert", hidden: true });
  const submit = h("button", { type: "submit", class: "btn btn-filled" }, submitLabel);
  const groups = h("div", { class: "group" }, fields.map((f) => f.row));
  const hints = fields.filter((f) => f.hint).map((f) => f.hint);
  const form = h(
    "form",
    {
      class: "auth-form",
      novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        error.hidden = true;
        submit.disabled = true;
        try {
          await onSubmit(Object.fromEntries(new FormData(form)));
        } catch (err) {
          error.textContent = errText(err);
          error.hidden = false;
        } finally {
          submit.disabled = false;
        }
      },
    },
    groups,
    hints.length ? h("p", { class: "group-footer" }, hints.join(" · ")) : null,
    extra,
    error,
    submit,
    footer
  );
  screen.append(navBar({ title: "", back: "/welcome" }), h("div", { class: "auth" }, largeTitle(title), form));
  return form;
}

async function afterAuth(user) {
  state.user = user;
  Object.assign(state, { plan: null, contacts: null, agenda: null, announcements: null });
  try {
    localStorage.setItem("user", JSON.stringify(user));
  } catch {}
  setLang(user.lang);
  if (ready(user)) {
    startStream();
    pushResync();
  }
  go("/home", { replace: true });
  // Signed in with a temporary password from an organizer: pick your own now.
  if (user.mustChange) SECURITY.passwordSheet({ forced: true });
}

function viewLogin(screen) {
  authForm(screen, {
    title: t("login"),
    submitLabel: t("login"),
    fields: [
      field({ label: t("email"), name: "email", type: "email", autocomplete: "email", placeholder: "name@example.com" }),
      field({ label: t("password"), name: "password", type: "password", autocomplete: "current-password" }),
    ],
    footer: h("div", {},
      h("p", { class: "auth-switch" }, h("a", { href: "/forgot", "data-link": true }, st("forgot"))),
      h("p", { class: "auth-switch" }, t("noAccount") + " ", h("a", { href: "/register", "data-link": true }, t("signup")))),
    onSubmit: async (data) => {
      const { user } = await api("POST", "/api/auth/login", data);
      await afterAuth(user);
    },
  });
}

// "Forgot password": asks for a one-time e-mail link (30 minutes).
function viewForgot(screen) {
  const note = h("p", { class: "group-footer", role: "status" }, st("forgotHint"));
  const form = authForm(screen, {
    title: st("forgotTitle"),
    submitLabel: st("forgotSend"),
    fields: [field({ label: t("email"), name: "email", type: "email", autocomplete: "email", placeholder: "name@example.com" })],
    extra: note,
    footer: h("p", { class: "auth-switch" }, h("a", { href: "/login", "data-link": true }, st("backToLogin"))),
    onSubmit: async (data) => {
      const r = await api("POST", "/api/auth/forgot", { email: data.email });
      note.textContent = r.mail ? st("forgotSent") : st("forgotNoMail");
      note.classList.add("form-ok");
      form.querySelector("button[type=submit]").hidden = true;
    },
  });
}

// The link from the e-mail: /reset#t=<code>. The code is read once and
// removed from the address bar, so it doesn't stay in the history.
function viewReset(screen) {
  const token = new URLSearchParams(location.hash.slice(1)).get("t") || sessionStorage.getItem("resetToken") || "";
  if (location.hash) {
    try {
      sessionStorage.setItem("resetToken", token);
    } catch {}
    history.replaceState(history.state, "", location.pathname);
  }
  authForm(screen, {
    title: st("resetTitle"),
    submitLabel: st("resetSave"),
    fields: [field({ label: st("newPw"), name: "password", type: "password", autocomplete: "new-password", hint: t("passwordHint") })],
    footer: h("p", { class: "auth-switch" }, h("a", { href: "/forgot", "data-link": true }, st("forgot"))),
    onSubmit: async (data) => {
      const { user } = await api("POST", "/api/auth/reset", { token, password: data.password });
      try {
        sessionStorage.removeItem("resetToken");
      } catch {}
      await afterAuth(user);
    },
  });
}

function viewRegister(screen) {
  let lang = getLang();
  const bot = SECURITY.captcha();
  const langField = {
    row: h(
      "div",
      { class: "field field-stack" },
      h("span", { class: "field-label" }, t("language")),
      segmented(LANGS.map((l) => [l.code, l.label]), lang, (v) => (lang = v), t("language"))
    ),
  };
  const form = authForm(screen, {
    title: t("signup"),
    submitLabel: t("createAccount"),
    fields: [
      field({ label: t("name"), name: "name", autocomplete: "name", maxlength: 60 }),
      field({ label: t("email"), name: "email", type: "email", autocomplete: "email", placeholder: "name@example.com" }),
      field({ label: t("password"), name: "password", type: "password", autocomplete: "new-password", hint: t("passwordHint") }),
      field({ label: t("entity"), name: "entity", autocomplete: "organization", required: false, maxlength: 60, placeholder: t("entityHint") }),
      { row: h("label", { class: "field" }, h("span", { class: "field-label" }, t("position")), positionSelect("", "position")) },
      field({ label: t("phone"), name: "phone", type: "tel", autocomplete: "tel", required: false, maxlength: 24, placeholder: t("phoneHint") }),
      { row: h("label", { class: "field switch-row" }, h("span", { class: "field-label" }, t("sharePhone")), h("input", { type: "checkbox", name: "sharePhone", value: "1", class: "switch", role: "switch", "aria-label": t("sharePhone") })) },
      langField,
    ],
    extra: h("div", {}, consentBlock(), bot.el),
    footer: h("p", { class: "auth-switch" }, t("haveAccount") + " ", h("a", { href: "/login", "data-link": true }, t("login"))),
    onSubmit: async (data) => {
      // The server checks this too; this just answers before the round trip.
      if (!data.kvkk) throw Object.assign(new Error("kvkk_required"), { code: "kvkk_required" });
      if (!data.abroad) throw Object.assign(new Error("abroad_required"), { code: "abroad_required" });
      const captcha = await bot.token();
      try {
        const { user } = await api("POST", "/api/auth/register", { ...data, sharePhone: data.sharePhone === "1", captcha, lang, kvkk: true, abroad: true, kvkkVersion: KVKK_VERSION });
        await afterAuth(user);
      } catch (err) {
        bot.reset(); // a Turnstile token works only once
        throw err;
      }
    },
  });
  form.querySelector(".group-footer").textContent = `${t("passwordHint")}. ${t("languageHint")} ${t("sharePhoneHint")}`;
}

// KVKK: the privacy notice must be acknowledged and the transfer abroad
// consented to before an account is created. Two separate boxes, because
// the law wants explicit consent kept apart from the notice.
function consentBlock() {
  const box = (name, text) =>
    h(
      "label",
      { class: "consent" },
      h("input", { type: "checkbox", name, value: "1", required: true }),
      h("span", { class: "consent-text" }, text)
    );
  const link = h(
    "button",
    {
      type: "button",
      class: "consent-link",
      onclick: (e) => {
        e.preventDefault(); // don't tick the box the link sits in
        openKvkk();
      },
    },
    t("kvkkLink")
  );
  const [before, after = ""] = t("kvkkAgree", { link: "\u0000" }).split("\u0000");
  return h(
    "div",
    { class: "consent-group" },
    box("kvkk", [before, link, after]),
    box("abroad", t("kvkkAbroad"))
  );
}

function openKvkk() {
  const doc = kvkkText(getLang());
  const { box, close } = gcSheet("kvkk-sheet");
  box.setAttribute("aria-label", doc.title);
  box.append(
    h("div", { class: "sheet-grab", "aria-hidden": "true" }),
    h(
      "div",
      { class: "kvkk-doc" },
      h("h2", {}, doc.title),
      h("p", {}, doc.intro),
      doc.sections.flatMap(([head, paras]) => [
        h("h3", {}, head),
        ...paras.map((p) => (Array.isArray(p) ? h("ul", {}, p.map((li) => h("li", {}, li))) : h("p", {}, p))),
      ])
    ),
    h("button", { type: "button", class: "btn btn-filled", onclick: close }, t("close"))
  );
}

// ------------------------------------------------------------------ agenda

async function loadAgenda(force) {
  if (state.agenda && !force) return state.agenda;
  const { agenda, plan } = await api("GET", force ? withFresh("/api/agenda") : "/api/agenda");
  state.agenda = agenda;
  if (Array.isArray(plan)) setPlan(plan);
  offSave("agenda:" + getLang(), agenda);
  return agenda;
}

// ------------------------------------------------------------------ my programme
// Starred sessions. Kept on the server (reminders go out from there) and in
// localStorage, so the list shows offline too.
function getPlan() {
  if (!state.plan) {
    let saved = [];
    try {
      saved = JSON.parse(localStorage.getItem("plan:" + state.user?.id)) || [];
    } catch {}
    state.plan = new Set(saved);
  }
  return state.plan;
}
function setPlan(ids) {
  state.plan = new Set(ids);
  try {
    localStorage.setItem("plan:" + state.user?.id, JSON.stringify(ids));
  } catch {}
}
async function togglePlan(id) {
  const on = !getPlan().has(id);
  const before = [...getPlan()];
  const next = new Set(before);
  on ? next.add(id) : next.delete(id);
  setPlan([...next]); // show it at once, undo if the server says no
  window.dispatchEvent(new Event("plan-updated"));
  haptic(on ? 12 : 6);
  try {
    const { plan } = await api("POST", "/api/plan", { id, on });
    setPlan(plan);
    toast(on ? t("planAdded") : t("planRemoved"));
  } catch (err) {
    setPlan(before);
    toast(errText(err));
  }
  window.dispatchEvent(new Event("plan-updated"));
  return on;
}
function planStar(s) {
  const on = getPlan().has(s.id);
  const label = on ? t("planRemove") : t("planAdd");
  return h("button", { type: "button", class: "plan-star" + (on ? " on" : ""), "aria-pressed": String(on), "aria-label": `${label}: ${s.title}`, title: label, onclick: (e) => {
    e.preventDefault();
    e.stopPropagation();
    togglePlan(s.id);
  } }, icon(on ? "starFill" : "star"));
}

function cachedAgenda() {
  return offRead("agenda:" + getLang())?.data || null;
}

function allSessions(agenda) {
  const out = [];
  for (const day of agenda.days) for (const s of day.sessions) out.push({ day, s, ...sessionTimes(day, s) });
  return out;
}

function liveCard(agenda) {
  const now = nowMs();
  const list = allSessions(agenda).filter((x) => x.s.status !== "cancelled");
  const first = list[0];
  const last = list.reduce((a, b) => (b.end > a.end ? b : a), list[0]);
  const card = h("section", { class: "live-card", "aria-live": "polite" });

  if (now < first.start - 864e5) {
    const days = Math.ceil((first.start - now) / 864e5);
    card.append(
      h("p", { class: "live-kicker" }, t("untilCongress")),
      h("p", { class: "countdown" }, t("days", { n: days })),
      h("p", { class: "live-sub" }, t("dates"))
    );
    return card;
  }
  if (now > last.end) {
    card.append(h("p", { class: "live-sub" }, t("congressOver")));
    return card;
  }

  const current = list.filter((x) => x.start <= now && now < x.end);
  const upcoming = list.filter((x) => x.start > now).sort((a, b) => a.start - b.start)[0];

  card.append(h("p", { class: "live-kicker" }, h("span", { class: "live-dot" }), t("live")));
  if (current.length) {
    for (const x of current) {
      const pct = Math.min(100, ((now - x.start) / (x.end - x.start)) * 100);
      card.append(
        h(
          "a",
          { class: "live-item", href: "/agenda/" + x.s.id, "data-link": true },
          h("span", { class: "live-label" }, t("now")),
          h("span", { class: "live-title" }, x.s.title),
          h("span", { class: "live-meta" }, `${x.s.location} · ${t("endsIn", { t: fmtDuration(x.end - now) })}`),
          h("span", { class: "progress" }, h("span", { class: "progress-bar", style: null, "data-pct": pct.toFixed(1) }))
        )
      );
    }
  } else {
    card.append(h("p", { class: "live-sub" }, t("nothingNow")));
  }
  if (upcoming) {
    card.append(
      h(
        "a",
        { class: "live-item next", href: "/agenda/" + upcoming.s.id, "data-link": true },
        h("span", { class: "live-label" }, t("next")),
        h("span", { class: "live-title" }, upcoming.s.title),
        h("span", { class: "live-meta" }, `${upcoming.s.start} · ${t("startsIn", { t: fmtDuration(upcoming.start - now) })}`)
      )
    );
  }
  // CSP blocks inline style attributes, so widths are set through the CSSOM.
  for (const bar of card.querySelectorAll(".progress-bar")) bar.style.width = bar.dataset.pct + "%";
  return card;
}

function statusBadge(s) {
  if (!s.status || s.status === "scheduled") return null;
  return h("span", { class: "status status-" + s.status }, t("status_" + s.status));
}

function sessionRow(day, s, now) {
  const { start, end } = sessionTimes(day, s);
  const live = start <= now && now < end && s.status !== "cancelled";
  const past = now >= end;
  // The star sits beside the link (a button can't go inside a link).
  return h("div", { class: "session-wrap" + (getPlan().has(s.id) ? " planned" : "") }, h(
    "a",
    {
      href: "/agenda/" + s.id,
      "data-link": true,
      class: "session" + (live ? " is-live" : "") + (past ? " is-past" : "") + (s.status === "cancelled" ? " is-cancelled" : ""),
    },
    h("span", { class: "session-time" }, h("span", {}, s.start), h("span", { class: "session-end" }, s.end)),
    h(
      "span",
      { class: "session-main" },
      h("span", { class: "session-type type-" + s.type }, live ? t("now") : t("type_" + s.type)),
      h("span", { class: "session-title" }, s.title),
      h("span", { class: "session-loc" }, s.location),
      s.audience?.length ? h("span", { class: "session-aud" }, s.audience.map(posLabel).join(" · ")) : null,
      statusBadge(s),
      s.note ? h("span", { class: "session-note" }, s.note) : null
    )
  ), planStar(s));
}

function viewAgenda(screen) {
  screen.append(
    largeTitle(t("tabAgenda"), h("a", { href: "/map", "data-link": true, class: "icon-btn", "aria-label": t("tabMap"), title: t("tabMap") }, icon("map")))
  );
  const body = h("div", { class: "agenda" });
  screen.append(body);
  let selected = sessionStorage.getItem("agendaDay");
  let timer;
  const pos = state.user.position;
  // all | plan (starred) | pos (sessions for my position)
  let filter = sessionStorage.getItem("agendaFilter") || "all";
  if (filter === "pos" && !pos) filter = "all";
  const banner = h("div");
  latestAnnouncement().then((a) => a && banner.replaceChildren(announcementBanner(a))).catch(() => {});

  const draw = (agenda) => {
    const today = dayKeyNow();
    if (!selected || !agenda.days.some((d) => d.date === selected)) {
      selected = agenda.days.some((d) => d.date === today) ? today : agenda.days[0].date;
    }
    const day = agenda.days.find((d) => d.date === selected);
    const now = nowMs();
    const plan = getPlan();
    const shown = day.sessions.filter((s) => filter === "all" || (filter === "plan" ? plan.has(s.id) : forPosition(s, pos)));
    const days = h(
      "div",
      { class: "day-picker", role: "tablist" },
      agenda.days.map((d) =>
        h(
          "button",
          {
            type: "button",
            role: "tab",
            "aria-selected": String(d.date === selected),
            class: "day" + (d.date === selected ? " on" : "") + (d.date === today ? " today" : "") + (d.sessions.some((x) => getPlan().has(x.id)) ? " has-plan" : ""),
            onclick: () => {
              selected = d.date;
              sessionStorage.setItem("agendaDay", selected);
              draw(agenda);
            },
          },
          h("span", { class: "day-wd" }, fmtDay(d.date, { weekday: "short" })),
          h("span", { class: "day-num" }, fmtDay(d.date, { day: "numeric" }))
        )
      )
    );
    // filter(Boolean): a null child would show up as the text "null".
    body.replaceChildren(...[
      banner,
      liveCard(agenda),
      days,
      h("div", { class: "pad-x" }, segmented([["all", t("all")], ["plan", plan.size ? `${t("planTab")} · ${plan.size}` : t("planTab")], ...(pos ? [["pos", posLabel(pos)]] : [])], filter, (v) => {
        filter = v;
        sessionStorage.setItem("agendaFilter", v);
        draw(agenda);
      }, t("tabAgenda"))),
      filter === "plan" ? planHint() : null,
      h(
        "div",
        { class: "section-head" },
        h("h2", {}, day.label),
        h("span", {}, `${fmtDay(day.date, { weekday: "long", day: "numeric", month: "long" })} · ${t("sessions", { n: shown.length })}`)
      ),
      shown.length
        ? h("div", { class: "group sessions" }, shown.map((s) => sessionRow(day, s, now)))
        : h("p", { class: "empty" }, filter === "plan" ? t("planEmpty") : t("sessions", { n: 0 })),
      h("p", { class: "fineprint" }, (agenda.draft ? t("draft") + " " : "") + t("localTime")),
    ].filter(Boolean));
  };

  const cached = state.agenda || cachedAgenda();
  if (cached) draw(cached);
  else body.append(h("div", { class: "loading" }));
  loadAgenda(!!state.agenda)
    .then(draw)
    .catch((e) => {
      const saved = offRead("agenda:" + getLang());
      if (!cached) return body.replaceChildren(h("p", { class: "empty" }, e.code === "network" ? t("offlineNone") : errText(e)));
      if (e.code === "network" && saved) body.prepend(savedStamp(saved.at));
    });
  timer = setInterval(() => state.agenda && draw(state.agenda), 30000);
  const onUpdate = () => state.agenda && draw(state.agenda);
  window.addEventListener("agenda-updated", onUpdate);
  window.addEventListener("plan-updated", onUpdate);
  return () => {
    clearInterval(timer);
    window.removeEventListener("agenda-updated", onUpdate);
    window.removeEventListener("plan-updated", onUpdate);
  };
}

// Under "My programme": reminders come 10 minutes before; a button if
// notifications are off on this phone.
function planHint() {
  const box = h("div", { class: "plan-hint" }, icon("bell", "plan-hint-ic"), h("span", {}, t("planRemind")));
  pushStatus().then((st) => {
    if (st !== "off") return;
    box.append(h("button", { type: "button", class: "btn btn-small", onclick: async () => {
      try {
        await pushSubscribe();
        toast(t("pushOn"));
        box.querySelector(".btn")?.remove();
      } catch (err) {
        toast(pushErrText(err));
      }
    } }, t("pushTurnOn")));
  }).catch(() => {});
  return box;
}

function viewSession(screen, { id }) {
  const draw = (agenda) => {
    let day, s;
    for (const d of agenda.days) {
      const f = d.sessions.find((x) => x.id === id);
      if (f) (day = d), (s = f);
    }
    if (!s) return go("/agenda", { replace: true });
    const { start, end } = sessionTimes(day, s);
    const now = nowMs();
    const live = start <= now && now < end && s.status !== "cancelled";
    const rows = [
      [ "clock", t("time"), `${fmtDay(day.date, { weekday: "long", day: "numeric", month: "long" })}, ${s.start} – ${s.end}` ],
      [ "pin", t("location"), s.location ],
      s.dressCode ? [ "shirt", t("dressCode"), s.dressCode ] : null,
      [ "people", t("forPositions"), s.audience?.length ? s.audience.map(posLabel).join(", ") : t("everyone") ],
    ].filter(Boolean);
    screen.replaceChildren(
      navBar({ title: t("tabAgenda"), back: "/agenda" }),
      h(
        "article",
        { class: "detail" },
        h("p", { class: "session-type type-" + s.type + (live ? " live" : "") }, live ? t("now") : t("type_" + s.type)),
        h("h1", { class: "detail-title" }, s.title),
        statusBadge(s),
        planButton(s),
        s.note ? h("p", { class: "detail-note" }, s.note) : null,
        live ? h("p", { class: "detail-live" }, t("endsIn", { t: fmtDuration(end - now) })) : null,
        h(
          "div",
          { class: "group" },
          rows.map(([ic, label, value]) =>
            h("div", { class: "row" }, icon(ic, "row-icon"), h("span", { class: "row-text" }, h("span", { class: "row-label" }, label), h("span", { class: "row-value" }, value)))
          )
        ),
        h("p", { class: "detail-desc" }, s.description),
        s.titleOriginal ? h("p", { class: "fineprint" }, t("translatedFrom")) : null,
        state.user.role === "admin" ? adminEditor(s) : null
      )
    );
  };
  const agenda = state.agenda || cachedAgenda();
  if (agenda) draw(agenda);
  loadAgenda(true).then(draw).catch(() => {});
  const onUpdate = () => state.agenda && draw(state.agenda);
  window.addEventListener("agenda-updated", onUpdate);
  window.addEventListener("plan-updated", onUpdate);
  return () => {
    window.removeEventListener("agenda-updated", onUpdate);
    window.removeEventListener("plan-updated", onUpdate);
  };
}

function planButton(s) {
  const on = getPlan().has(s.id);
  return h("div", { class: "plan-cta" },
    h("button", { type: "button", class: "btn " + (on ? "btn-tinted" : "btn-filled"), "aria-pressed": String(on), onclick: () => togglePlan(s.id) },
      icon(on ? "starFill" : "star"), on ? t("planIn") : t("planAdd")),
    on ? h("p", { class: "fineprint" }, t("planRemind")) : "");
}

// Organizers (ADMIN_EMAILS on the server) can push live changes.
function adminEditor(s) {
  let status = s.status || "scheduled";
  const start = h("input", { type: "time", value: s.start, "aria-label": t("start") });
  const end = h("input", { type: "time", value: s.end, "aria-label": t("end") });
  const loc = h("input", { type: "text", value: s.locationOriginal || s.location, maxlength: 120, "aria-label": t("location") });
  const note = h("textarea", { rows: 2, maxlength: 280, "aria-label": t("note") }, s.noteOriginal || s.note || "");
  const audience = new Set(s.audience || []);
  const chips = h("div", { class: "chips" }, POSITIONS.map((p) => {
    const b = h("button", { type: "button", class: "chip" + (audience.has(p) ? " on" : ""), "aria-pressed": String(audience.has(p)) }, posLabel(p));
    b.addEventListener("click", () => {
      audience.has(p) ? audience.delete(p) : audience.add(p);
      b.classList.toggle("on", audience.has(p));
      b.setAttribute("aria-pressed", String(audience.has(p)));
    });
    return b;
  }));
  const btn = h("button", { type: "submit", class: "btn btn-filled" }, t("save"));
  return h(
    "form",
    {
      class: "admin",
      onsubmit: async (e) => {
        e.preventDefault();
        btn.disabled = true;
        try {
          await api("PATCH", "/api/agenda/sessions/" + s.id, { status, start: start.value, end: end.value, location: loc.value, note: note.value, audience: [...audience] });
          toast(t("saved"));
          await loadAgenda(true);
          window.dispatchEvent(new Event("agenda-updated"));
        } catch (err) {
          toast(errText(err));
        } finally {
          btn.disabled = false;
        }
      },
    },
    h("h2", { class: "group-header" }, `${t("organizer")} · ${t("editSession")}`),
    h(
      "div",
      { class: "group" },
      h("div", { class: "field field-stack" }, h("span", { class: "field-label" }, t("status")),
        segmented(["scheduled", "delayed", "moved", "cancelled"].map((v) => [v, t("status_" + v)]), status, (v) => (status = v), t("status"))),
      h("label", { class: "field" }, h("span", { class: "field-label" }, t("start")), start),
      h("label", { class: "field" }, h("span", { class: "field-label" }, t("end")), end),
      h("label", { class: "field" }, h("span", { class: "field-label" }, t("location")), loc),
      h("label", { class: "field field-stack" }, h("span", { class: "field-label" }, t("note")), note),
      h("div", { class: "field field-stack" }, h("span", { class: "field-label" }, t("forPositions")), chips, h("span", { class: "row-label" }, t("audienceHint")))
    ),
    btn
  );
}

// ------------------------------------------------------------------ map

const isApple = /iPhone|iPad|Macintosh/.test(navigator.userAgent);

function directionsUrl(p) {
  return isApple
    ? `https://maps.apple.com/?daddr=${p.lat},${p.lng}&q=${encodeURIComponent(p.name.en)}`
    : `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
}

function currentTheme() {
  const pref = document.documentElement.dataset.theme;
  if (pref === "light" || pref === "dark") return pref;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

// Map tiles: Esri's grey canvas basemaps (no key needed). CARTO's free
// basemaps now ask for an API key and return blank tiles.
const esriTiles = (name) => `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/${name}/MapServer/tile/{z}/{y}/{x}`;
const ESRI_ATTR = 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

function viewMap(screen) {
  const lang = getLang();
  let cat = "all";
  let selected = null;
  const mapEl = h("div", { class: "map", role: "application", "aria-label": t("tabMap") });
  const list = h("div", { class: "group places" });
  const card = h("div", { class: "place-card", hidden: true });
  const locateBtn = h("button", { type: "button", class: "map-btn", "aria-label": t("locateMe"), title: t("locateMe") }, icon("locate"));

  screen.classList.add("map-screen");
  screen.append(
    navBar({ title: t("tabMap"), back: "/agenda" }),
    h("div", { class: "map-wrap" }, mapEl, locateBtn, card),
    h(
      "div",
      { class: "map-sheet" },
      segmented([["all", t("all")], ["congress", t("cat_congress")], ["transport", t("cat_transport")], ["explore", t("cat_explore")]], cat, (v) => {
        cat = v;
        drawList();
      }, t("places")),
      list
    )
  );

  // Leaflet (~160 KB) is only fetched when the map opens, so it no longer
  // slows down every app start.
  let L = null;
  let alive = true;
  let map, tiles, markers = {}, meMarker, unbind;
  const startMap = () => {
    if (!alive) return;
    L = window.L;
    if (!L) return mapEl.append(h("p", { class: "empty" }, t("err_network")));
    map = L.map(mapEl, { zoomControl: false, attributionControl: true }).setView(CENTER, 12);
    const fitAll = () => map.fitBounds(L.latLngBounds(PLACES.map((p) => [p.lat, p.lng])), { padding: [28, 28] });
    const setTiles = () => {
      if (tiles) tiles.remove();
      const tone = currentTheme() === "dark" ? "Dark" : "Light";
      tiles = L.layerGroup([
        L.tileLayer(esriTiles(`World_${tone}_Gray_Base`), { maxZoom: 19, maxNativeZoom: 16, attribution: ESRI_ATTR }),
        L.tileLayer(esriTiles(`World_${tone}_Gray_Reference`), { maxZoom: 19, maxNativeZoom: 16 }),
      ]).addTo(map);
    };
    setTiles();
    for (const p of PLACES) {
      const m = L.marker([p.lat, p.lng], {
        icon: L.divIcon({ className: "pin pin-" + p.cat, html: "<span></span>", iconSize: [22, 22], iconAnchor: [11, 11] }),
        title: p.name[lang],
        keyboard: true,
      }).addTo(map);
      m.on("click", () => select(p, false));
      markers[p.id] = m;
    }
    const mq = matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", setTiles);
    window.addEventListener("theme-changed", setTiles);
    setTimeout(() => {
      map.invalidateSize();
      fitAll();
    }, 50);
    unbind = () => {
      mq.removeEventListener("change", setTiles);
      window.removeEventListener("theme-changed", setTiles);
      map.remove();
    };
    if (selected) select(PLACES.find((p) => p.id === selected), false);
  };
  loadLeaflet().then(startMap, startMap);

  locateBtn.addEventListener("click", () => {
    if (!navigator.geolocation || !map) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const ll = [pos.coords.latitude, pos.coords.longitude];
        if (meMarker) meMarker.setLatLng(ll);
        else meMarker = L.circleMarker(ll, { radius: 8, color: "#fbfaf4", weight: 3, fillColor: "#720000", fillOpacity: 1 }).addTo(map);
        map.flyTo(ll, 14);
      },
      () => toast(t("err_generic")),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });

  function select(p, fly = true) {
    selected = p.id;
    for (const [pid, m] of Object.entries(markers)) m.getElement()?.classList.toggle("on", pid === p.id);
    if (map && fly) map.flyTo([p.lat, p.lng], 15, { duration: 0.6 });
    card.hidden = false;
    card.replaceChildren(
      h("div", { class: "place-card-text" }, h("strong", {}, p.name[lang]), h("span", {}, p.desc[lang])),
      h("a", { class: "btn btn-small", href: directionsUrl(p), target: "_blank", rel: "noopener" }, t("directions"))
    );
    drawList();
  }

  function drawList() {
    const items = PLACES.filter((p) => cat === "all" || p.cat === cat);
    const rows = items.map((p) =>
      h(
        "button",
        { type: "button", class: "row place" + (p.id === selected ? " on" : ""), onclick: () => { select(p); mapEl.scrollIntoView({ behavior: "smooth", block: "center" }); } },
        h("span", { class: "pin-dot pin-" + p.cat }),
        h("span", { class: "row-text" }, h("span", { class: "row-value" }, p.name[lang]), h("span", { class: "row-label" }, t("cat_" + p.cat))),
        icon("chevron", "row-chevron")
      )
    );
    if (cat === "all" || cat === "congress") {
      rows.unshift(h("div", { class: "row muted" }, h("span", { class: "pin-dot pin-congress" }), h("span", { class: "row-text" }, h("span", { class: "row-value" }, t("venueTba")))));
    }
    list.replaceChildren(...rows);
  }
  drawList();
  return () => {
    alive = false;
    if (unbind) unbind();
  };
}

// ------------------------------------------------------------------ messages

async function refreshConversations() {
  const { conversations } = await api("GET", "/api/conversations");
  state.conversations = conversations;
  state.unread = conversations.reduce((n, c) => n + c.unread, 0);
  updateBadge();
  return conversations;
}

function convTitle(c) {
  return c.id === "general" ? t("general") : c.peer.name;
}

function viewConversations(screen) {
  const compose = h("a", { href: "/messages/new", "data-link": true, class: "icon-btn", "aria-label": t("newMessage"), title: t("newMessage") }, icon("compose"));
  const list = h("div", { class: "group convs" });
  screen.append(largeTitle(t("tabMessages"), compose), list);
  const draw = (convs) => {
    list.replaceChildren(
      ...convs.map((c) => {
        const last = c.last;
        const preview = last ? (last.from === state.user.id ? `${t("you")}: ` : c.id === "general" ? `${last.fromName}: ` : "") + last.text : c.id === "general" ? t("generalSub") : "";
        return h(
          "a",
          { href: "/messages/" + encodeURIComponent(c.id), "data-link": true, class: "row conv" + (c.unread ? " has-unread" : "") },
          c.id === "general" ? h("span", { class: "avatar avatar-general" }, icon("people")) : avatar(c.peer),
          h(
            "span",
            { class: "row-text" },
            h("span", { class: "conv-top" }, h("span", { class: "row-value" }, convTitle(c)), last ? h("time", { class: "conv-time" }, fmtTime(last.at)) : null),
            h("span", { class: "conv-bottom" }, h("span", { class: "row-label conv-preview" }, preview), c.unread ? h("span", { class: "pill", "aria-label": t("unread", { n: c.unread }) }, c.unread) : null)
          )
        );
      })
    );
  };
  if (state.conversations) draw(state.conversations);
  else list.append(h("div", { class: "loading" }));
  refreshConversations().then(draw).catch((e) => toast(errText(e)));
  const onMsg = () => state.conversations && draw(state.conversations);
  window.addEventListener("conversations-updated", onMsg);
  return () => window.removeEventListener("conversations-updated", onMsg);
}

function fmtTime(ms) {
  const d = new Date(ms);
  if (d.toDateString() === new Date().toDateString()) return fmtClock(ms);
  return new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short" }).format(d);
}

function viewPeople(screen) {
  const search = h("input", { type: "search", class: "search", placeholder: t("searchPeople"), "aria-label": t("searchPeople"), autocomplete: "off" });
  const list = h("div", { class: "group" });
  screen.append(navBar({ title: t("newMessage"), back: "/messages" }), h("div", { class: "pad" }, search), list);
  let people = [];
  const draw = () => {
    const q = search.value.trim().toLocaleLowerCase(locale());
    const items = people.filter((p) => !q || `${p.name} ${p.entity}`.toLocaleLowerCase(locale()).includes(q));
    if (!items.length) return list.replaceChildren(h("p", { class: "empty" }, t("noPeople")));
    list.replaceChildren(
      ...items.map((p) =>
        h(
          "button",
          {
            type: "button",
            class: "row",
            onclick: async () => {
              const { id } = await api("POST", "/api/conversations/dm", { userId: p.id });
              go("/messages/" + encodeURIComponent(id), { replace: true });
            },
          },
          avatar(p),
          h("span", { class: "row-text" }, h("span", { class: "row-value" }, p.name), h("span", { class: "row-label" }, [p.entity, LANGS.find((l) => l.code === p.lang)?.label].filter(Boolean).join(" · "))),
          icon("chevron", "row-chevron")
        )
      )
    );
  };
  search.addEventListener("input", draw);
  api("GET", "/api/people").then((d) => {
    people = d.people;
    draw();
  }).catch((e) => toast(errText(e)));
}

function bubble(m, prev) {
  const mine = m.from === state.user.id;
  const showName = !mine && (!prev || prev.from !== m.from) && m.conv === "general";
  let showingOriginal = false;
  const text = h("span", { class: "bubble-text" }, m.text);
  const toggle = m.translated
    ? h(
        "button",
        {
          type: "button",
          class: "translated",
          onclick: () => {
            showingOriginal = !showingOriginal;
            text.textContent = showingOriginal ? m.original : m.text;
            toggle.textContent = `${showingOriginal ? LANGS.find((l) => l.code === m.lang)?.label || m.lang : t("translatedFrom")} · ${showingOriginal ? t("showTranslation") : t("showOriginal")}`;
          },
        },
        `${t("translatedFrom")} · ${t("showOriginal")}`
      )
    : null;
  const bubbleEl = h("div", { class: "bubble", title: fmtClock(m.at) }, text, h("time", { class: "msg-time" }, fmtClock(m.at)));
  // Long press (phones) or right click (computers) on someone else's message: report it.
  if (!mine) {
    let shownAt = 0;
    const report = () => {
      if (Date.now() - shownAt < 1500) return; // Android sends both a long press and a context menu
      shownAt = Date.now();
      haptic(15);
      SECURITY.reportSheet({ id: m.from, name: m.fromName }, m);
    };
    let timer = null, x = 0, y = 0;
    const cancel = () => clearTimeout(timer);
    bubbleEl.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      cancel();
      report();
    });
    bubbleEl.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return;
      x = e.clientX;
      y = e.clientY;
      timer = setTimeout(report, 550);
    });
    bubbleEl.addEventListener("pointermove", (e) => Math.hypot(e.clientX - x, e.clientY - y) > 10 && cancel());
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) bubbleEl.addEventListener(ev, cancel);
  }
  return h(
    "div",
    { class: "msg" + (mine ? " mine" : ""), "data-id": m.id },
    showName ? h("button", { type: "button", class: "msg-name", onclick: () => openPerson(m.from) }, m.fromName) : null,
    bubbleEl,
    toggle
  );
}

function viewChat(screen, { id }) {
  screen.classList.add("chat-screen");
  const isGeneral = id === "general";
  const header = navBar({ title: isGeneral ? t("general") : "…", back: "/messages" });
  const scroller = h("div", { class: "chat", role: "log", "aria-live": "polite" });
  const input = h("textarea", { rows: 1, placeholder: t("messagePlaceholder"), "aria-label": t("messagePlaceholder"), maxlength: 2000, enterkeyhint: "send" });
  const sendBtn = h("button", { type: "submit", class: "send", "aria-label": t("send"), disabled: true }, icon("send"));
  const composer = h("form", { class: "composer" }, input, sendBtn);
  screen.append(header, scroller, composer);

  const messages = [];
  let lastDay = null;
  const append = (m, animate) => {
    if (messages.some((x) => x.id === m.id)) return;
    const day = fmtMsgDay(m.at);
    if (day !== lastDay) {
      scroller.append(h("p", { class: "chat-day" }, day));
      lastDay = day;
    }
    const el = bubble(m, messages[messages.length - 1]);
    if (animate) el.classList.add("pop");
    scroller.append(el);
    messages.push(m);
  };
  const toBottom = () => (scroller.scrollTop = scroller.scrollHeight);
  // Several messages arriving together send one "read" call, and the
  // unread badge is cleared locally instead of reloading every conversation.
  let readTimer = null;
  const markRead = () => {
    clearTimeout(readTimer);
    readTimer = setTimeout(() => {
      api("POST", `/api/conversations/${encodeURIComponent(id)}/read`).catch(() => {});
      const c = state.conversations?.find((x) => x.id === id);
      if (c) {
        c.unread = 0;
        state.unread = state.conversations.reduce((n, x) => n + x.unread, 0);
        updateBadge();
      } else refreshConversations().catch(() => {});
    }, 1500);
  };

  api("GET", `/api/conversations/${encodeURIComponent(id)}/messages`)
    .then((d) => {
      const title = isGeneral ? t("general") : d.peer?.name || "";
      if (d.peer) {
        // Profile, block and report for the person in this chat.
        header.lastElementChild.replaceWith(h("button", { type: "button", class: "nav-action", "aria-label": st("more"), onclick: () => openPerson(d.peer.id) }, "•••"));
      }
      if (d.blocked) composer.replaceWith(h("p", { class: "fineprint center chat-blocked" }, st(d.blocked === "you" ? "blockedNote" : "blockedThem")));
      header.querySelector(".nav-title").replaceChildren(
        h("span", {}, title),
        h("small", {}, isGeneral ? t("generalSub") : [d.peer?.entity, LANGS.find((l) => l.code === d.peer?.lang)?.label].filter(Boolean).join(" · "))
      );
      if (!d.messages.length) scroller.append(h("p", { class: "empty chat-empty" }, t("noMessages")));
      d.messages.forEach((m) => append(m));
      toBottom();
      markRead();
    })
    .catch(() => go("/messages", { replace: true }));

  const autosize = () => {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 140) + "px";
    sendBtn.disabled = !input.value.trim();
  };
  input.addEventListener("input", autosize);
  input.addEventListener("keydown", (e) => {
    const touch = matchMedia("(pointer: coarse)").matches;
    if (e.key === "Enter" && !e.shiftKey && !touch && !e.isComposing) {
      e.preventDefault();
      composer.requestSubmit();
    }
  });
  composer.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    sendBtn.disabled = true;
    try {
      const { message } = await api("POST", `/api/conversations/${encodeURIComponent(id)}/messages`, { text });
      scroller.querySelector(".chat-empty")?.remove();
      append(message, true);
      input.value = "";
      autosize();
      toBottom();
    } catch (err) {
      toast(errText(err));
      sendBtn.disabled = false;
    }
    input.focus();
  });

  const onMsg = (e) => {
    const m = e.detail;
    if (m.conv !== id) return;
    scroller.querySelector(".chat-empty")?.remove();
    const nearBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 120;
    append(m, true);
    if (nearBottom || m.from === state.user.id) toBottom();
    markRead();
  };
  // An organizer removed a message from the general chat.
  const onRemoved = (e) => {
    if (e.detail.conv !== id) return;
    scroller.querySelector(`.msg[data-id="${CSS.escape(e.detail.id)}"]`)?.remove();
    const i = messages.findIndex((x) => x.id === e.detail.id);
    if (i >= 0) messages.splice(i, 1);
  };
  window.addEventListener("chat-message", onMsg);
  window.addEventListener("chat-removed", onRemoved);
  return () => {
    window.removeEventListener("chat-message", onMsg);
    window.removeEventListener("chat-removed", onRemoved);
  };
}

// ------------------------------------------------------------------ meet (swipe)

function matchOverlay(peer, conv) {
  const close = () => box.remove();
  const box = h(
    "div",
    { class: "overlay", role: "dialog", "aria-modal": "true", "aria-label": t("itsAMatch") },
    h(
      "div",
      { class: "match-box" },
      h("div", { class: "match-pair" }, avatar(state.user), avatar(peer)),
      h("h2", {}, t("itsAMatch")),
      h("p", {}, t("matchText", { name: peer.name })),
      h("button", { type: "button", class: "btn btn-filled", onclick: () => { close(); go("/messages/" + encodeURIComponent(conv)); } }, t("sayHello")),
      h("button", { type: "button", class: "btn btn-plain", onclick: close }, t("keepSwiping"))
    )
  );
  document.body.append(box);
  box.querySelector(".btn-filled").focus();
  celebrate();
}

function viewMeet(screen) {
  const strip = h("div", { class: "matches-strip", "aria-label": t("matches") });
  const deckEl = h("div", { class: "deck" });
  const nopeBtn = h("button", { type: "button", class: "swipe-btn nope", "aria-label": t("pass") }, icon("xmark"));
  const likeBtn = h("button", { type: "button", class: "swipe-btn like", "aria-label": t("like") }, icon("heart"));
  screen.append(
    largeTitle(t("tabMeet")),
    h("p", { class: "group-footer meet-intro" }, t("meetIntro")),
    strip,
    deckEl,
    h("div", { class: "swipe-actions" }, nopeBtn, likeBtn)
  );
  let deck = [];
  let busy = false;

  const drawMatches = async () => {
    try {
      const { matches } = await api("GET", "/api/meet/matches");
      strip.hidden = !matches.length;
      strip.replaceChildren(
        ...matches.map((m) =>
          h("a", { class: "match-chip", href: "/messages/" + encodeURIComponent(m.conv), "data-link": true }, avatar(m), h("span", {}, m.name.split(" ")[0]))
        )
      );
    } catch {}
  };

  const card = (p, behind) => {
    const langLabel = LANGS.find((l) => l.code === p.lang)?.label;
    return h(
      "article",
      { class: "card" + (behind ? " behind" : ""), "data-id": p.id, "aria-label": p.name },
      h("span", { class: "card-stamp like" }, t("like")),
      h("span", { class: "card-stamp nope" }, t("pass")),
      p.again ? h("span", { class: "card-again" }, "↺ " + t("meetAgain")) : null,
      h("div", { class: "card-face" }, avatar(p)),
      h("h2", { class: "card-name" }, p.name),
      h("p", { class: "card-sub" }, [p.entity, langLabel].filter(Boolean).join(" · ")),
      p.bio ? h("p", { class: "card-bio" }, p.bio) : null,
      p.bioTranslated ? h("p", { class: "card-note" }, t("translatedFrom")) : null
    );
  };

  const draw = () => {
    if (!deck.length) {
      nopeBtn.disabled = likeBtn.disabled = true;
      deckEl.replaceChildren(h("div", { class: "deck-empty" }, icon("meet"), h("p", {}, t("deckEmpty"))));
      return;
    }
    nopeBtn.disabled = likeBtn.disabled = false;
    const cards = deck.slice(0, 2).map((p, i) => card(p, i === 1)).reverse();
    deckEl.replaceChildren(...cards);
    attachDrag(deckEl.lastElementChild);
  };

  const decide = async (like, el) => {
    if (busy || !deck.length) return;
    busy = true;
    const p = deck[0];
    const top = el || deckEl.querySelector(".card:not(.behind)");
    if (top) {
      top.classList.add("leaving");
      top.style.transform = `translateX(${like ? 140 : -140}%) rotate(${like ? 24 : -24}deg)`;
      top.style.opacity = "0";
    }
    try {
      const r = await api("POST", "/api/meet/swipe", { userId: p.id, like });
      if (r.match) {
        matchOverlay(r.peer, r.conv);
        drawMatches();
      }
    } catch (e) {
      toast(errText(e));
    }
    setTimeout(() => {
      deck.shift();
      busy = false;
      if (deck.length < 3) load(); else draw();
    }, 300);
  };

  function attachDrag(el) {
    if (!el) return;
    let startX = 0, startY = 0, dx = 0, dragging = false;
    const like = el.querySelector(".card-stamp.like");
    const nope = el.querySelector(".card-stamp.nope");
    el.addEventListener("pointerdown", (e) => {
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      dx = 0;
      el.classList.remove("snap");
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      dx = e.clientX - startX;
      const dy = (e.clientY - startY) * 0.3;
      el.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 18}deg)`;
      like.style.opacity = String(Math.max(0, Math.min(1, dx / 90)));
      nope.style.opacity = String(Math.max(0, Math.min(1, -dx / 90)));
    });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      if (Math.abs(dx) > 100) return decide(dx > 0, el);
      el.classList.add("snap");
      el.style.transform = "";
      like.style.opacity = nope.style.opacity = "0";
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }

  const load = async () => {
    try {
      const { deck: fresh } = await api("GET", "/api/meet/deck");
      const have = new Set(deck.map((p) => p.id));
      deck = deck.concat(fresh.filter((p) => !have.has(p.id)));
    } catch (e) {
      toast(errText(e));
    }
    draw();
  };

  nopeBtn.addEventListener("click", () => decide(false));
  likeBtn.addEventListener("click", () => {
    if (!busy && deck.length) heartBurst(likeBtn);
    decide(true);
  });
  const onKey = (e) => {
    if (e.target.closest("input, textarea")) return;
    if (e.key === "ArrowLeft") decide(false);
    if (e.key === "ArrowRight") decide(true);
  };
  document.addEventListener("keydown", onKey);
  deckEl.append(h("div", { class: "loading" }));
  load();
  drawMatches();
  return () => document.removeEventListener("keydown", onKey);
}

// ------------------------------------------------------------------ plenary hall
// A 600-seat auditorium in 3D. Everyone who has the app open right now takes
// a seat, delegations sit together. Drag to turn, pinch to zoom, tap a person.

const hallGroup = (p) => countryOf(p.entity)?.code || (p.entity || "").trim().toLowerCase() || "?";

// /plenary?demo=600 fills the hall with sample people (only on this screen),
// to see how a full congress looks. Nothing is stored.
function demoHall(n, me) {
  const first = ["Zofia", "Luca", "Elif", "Mateo", "Anna", "Jonas", "Ayşe", "Marta", "Tom", "Ines", "Kemal", "Sofia", "Piotr", "Lea", "Emre", "Nina", "Ali", "Julia", "Can", "Eva"];
  const where = [["AIESEC in Türkiye", 0.24], ["AIESEC in Poland", 0.14], ["AIESEC in Germany", 0.1], ["AIESEC in Italy", 0.08], ["AIESEC in Spain", 0.07], ["AIESEC in Portugal", 0.05], ["AIESEC in Romania", 0.05], ["AIESEC in Greece", 0.04], ["AIESEC in France", 0.04], ["AIESEC in Netherlands", 0.04], ["AIESEC in Austria", 0.03], ["AIESEC in Czechia", 0.03], ["AIESEC in Hungary", 0.03], ["AIESEC in Belgium", 0.02], ["AIESEC in Croatia", 0.02], ["AIESEC in Serbia", 0.02]];
  const out = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n - 1; i++) {
    let r = rnd(), entity = where[0][0];
    for (const [e, w] of where) if ((r -= w) <= 0) { entity = e; break; }
    out.push({ id: "demo-hall-" + i, name: first[Math.floor(rnd() * first.length)] + " " + String.fromCharCode(65 + Math.floor(rnd() * 26)) + ".", entity, lang: "en", photo: "", sample: true });
  }
  out.push(me);
  return out;
}

function viewPlenary(screen) {
  let stop = null, gone = false;
  const wait = h("div", { class: "loading", role: "status" });
  screen.append(navBar({ title: t("tabPlenary"), back: "/home" }), wait);
  const open = () =>
    loadHall().then(
      () => {
        if (gone) return;
        screen.replaceChildren();
        stop = plenaryHall(screen);
      },
      () => {
        if (gone) return;
        wait.replaceWith(h("p", { class: "empty" }, t(navigator.onLine === false ? "err_network" : "err_generic")), h("p", { class: "center" }, h("button", { type: "button", class: "btn btn-tinted btn-small", onclick: () => render() }, "⟲")));
      }
    );
  open();
  return () => {
    gone = true;
    stop?.();
  };
}

function plenaryHall(screen) {
  const params = new URLSearchParams(location.search);
  const demoN = Math.min(600, Number(params.get("demo")) || 0);
  const admin = state.user.role === "admin";
  const hall = h("div", { class: "hall hall3d", role: "group", "aria-label": t("tabPlenary") });
  const ctrl = (cls, label, onclick, content) => h("button", { type: "button", class: "hall-btn " + cls, "aria-label": label, title: label, onclick }, content);
  const meBtn = ctrl("hall-me", t("hallFindMe"), () => view3d.focusMe() && showPerson(publicMe()), [icon("locate"), h("span", {}, t("hallFindMe"))]);
  const sitBtn = ctrl("hall-sit", t("hallSit"), () => view3d.sitDown(), [h("span", { "aria-hidden": "true" }, "🪑"), h("span", {}, t("hallSit"))]);
  sitBtn.hidden = true;
  const soundBtn = ctrl("", t("hallSound"), () => {
    const on = view3d.videoSound();
    soundBtn.textContent = on ? "🔊" : "🔇";
  }, "🔇");
  soundBtn.hidden = true;
  const leftCol = h("div", { class: "hall-left" }, meBtn, sitBtn);
  hall.append(
    h("div", { class: "hall-ctrls" }, leftCol, h("div", { class: "hall-zoom" },
      ctrl("", t("hallZoomIn"), () => view3d.zoom(0.7), "+"),
      ctrl("", t("hallZoomOut"), () => view3d.zoom(1.4), "−"),
      ctrl("hall-spin", t("hallSpin"), () => view3d.spin(), "360°"),
      ctrl("hall-reset", t("hallReset"), () => { sheet?.remove(); sheet = null; view3d.reset(); }, "⟲"),
      soundBtn))
  );
  const count = h("p", { class: "hall-count", "aria-live": "polite" });
  const bar = h("span", { class: "hall-cap-fill" });
  const groupsEl = h("div", { class: "hall-groups", role: "group", "aria-label": t("hallDelegations") });
  const tools = h("div", { class: "hall-tools" },
    h("button", { type: "button", class: "btn btn-tinted btn-small", onclick: () => openWardrobe() }, icon("shirt"), t("hallDress")),
    admin ? h("button", { type: "button", class: "btn btn-tinted btn-small", onclick: () => openScreenEditor() }, icon("tv"), t("hallScreen")) : null);

  // ---- hall chat ----
  const chatList = h("div", { class: "pchat-list", "data-empty": t("hallChatEmpty"), role: "log", "aria-live": "polite", "aria-label": t("hallChat") });
  const chatInput = h("input", { type: "text", class: "pchat-input", maxlength: "200", placeholder: t("hallChatPlaceholder"), "aria-label": t("hallChatPlaceholder"), enterkeyhint: "send", autocomplete: "off" });
  const chatSend = h("button", { type: "submit", class: "pchat-send", "aria-label": t("send") }, icon("send"));
  const chatOff = h("p", { class: "fineprint pchat-off" }, t("hallChatOff"));
  chatOff.hidden = true;
  const chatForm = h("form", { class: "pchat-form", onsubmit: (e) => { e.preventDefault(); sendChat(); } }, chatInput, chatSend);
  const chatToggle = admin ? h("button", { type: "button", class: "pchat-toggle", onclick: () => toggleChat() }) : null;
  const chatBox = h("section", { class: "pchat", "aria-label": t("hallChat") },
    h("div", { class: "pchat-head" }, h("span", { class: "pchat-title" }, t("hallChat")), h("span", { class: "pchat-live" }, t("hallChatLive")), chatToggle),
    chatList, chatOff, chatForm);

  screen.append(
    navBar({ title: t("tabPlenary"), back: "/home" }),
    h("div", { class: "pad-top" }),
    hall,
    tools,
    chatBox,
    h("div", { class: "hall-stats" }, count, h("span", { class: "hall-cap", "aria-hidden": "true" }, bar)),
    groupsEl,
    h("p", { class: "fineprint" }, demoN ? t("hallDemo") : t("plenaryHint"))
  );
  let sheet = null;
  let alive = true;
  let focus = null;
  let lastPeople = [];
  let chatOn = true;
  let since = 0;
  const shown = new Map(); // message id -> row

  const showPerson = (p) => {
    sheet?.remove();
    sheet = null;
    if (!p) return;
    const mine = p.id === state.user.id;
    const seat = view3d.seatOf(p.id);
    const c = countryOf(p.entity);
    const sub = p.team
      ? ["CC Delight", p.role].filter(Boolean).join(" · ")
      : [c ? flag(c.code) + " " + (p.entity || c.name) : p.entity, seat?.team ? "CC Delight" : seat ? t("hallSeat", { row: seat.row, seat: seat.num }) : ""].filter(Boolean).join(" · ");
    const canMessage = !mine && !p.sample && (!p.team || p.uid);
    sheet = h(
      "div",
      { class: "person-sheet" + (p.team ? " team" : "") },
      avatar(p),
      h("span", { class: "row-text" }, h("span", { class: "row-value" }, mine ? `${p.name} (${t("you")})` : p.name), h("span", { class: "row-label" }, sub)),
      canMessage
        ? h("button", { type: "button", class: "btn btn-small", onclick: async () => {
            try {
              const { id } = await api("POST", "/api/conversations/dm", { userId: p.uid || p.id });
              go("/messages/" + encodeURIComponent(id));
            } catch (e) {
              toast(errText(e));
            }
          } }, t("send"))
        : null,
      h("button", { type: "button", class: "sheet-x", "aria-label": t("close"), onclick: () => { sheet?.remove(); sheet = null; view3d.select(null); } }, "×")
    );
    hall.append(sheet);
  };

  let moveTimer = 0, pendingMove = null;
  const postMove = (m) => {
    if (demoN) return;
    pendingMove = m;
    if (moveTimer) return;
    const flush = () => {
      moveTimer = 0;
      const body = pendingMove;
      pendingMove = null;
      if (body) api("POST", "/api/plenary/move", body).catch(() => {});
    };
    flush();
    moveTimer = setTimeout(() => (pendingMove ? flush() : (moveTimer = 0)), 700);
  };

  const view3d = createHall3D({
    container: hall,
    meId: state.user.id,
    groupOf: hallGroup,
    labels: { you: t("you"), screen: "PLENARY · ANTALYA 2027", team: "CC DELIGHT" },
    onPick: (p) => showPerson(p),
    onMove: postMove,
    onWalkChange: (walking) => {
      sitBtn.hidden = !walking;
      if (walking) toastOnce("hallWalkTip");
    },
  });

  const drawGroups = (people) => {
    const by = new Map();
    for (const p of people) {
      const k = hallGroup(p);
      const g = by.get(k) || { k, n: 0, c: countryOf(p.entity), label: p.entity };
      g.n++;
      by.set(k, g);
    }
    const list = [...by.values()].filter((g) => g.k !== "?").sort((a, b) => b.n - a.n).slice(0, 14);
    if (focus && !by.has(focus)) {
      focus = null;
      view3d.highlight(null);
    }
    groupsEl.hidden = list.length < 2;
    groupsEl.replaceChildren(
      ...list.map((g) =>
        h("button", { type: "button", class: "hall-chip" + (focus === g.k ? " on" : ""), "aria-pressed": String(focus === g.k), onclick: () => {
          focus = focus === g.k ? null : g.k;
          view3d.highlight(focus);
          drawGroups(lastPeople);
        } }, g.c ? h("span", { class: "hall-flag" }, flag(g.c.code)) : null, h("span", { class: "hall-chip-name" }, g.c ? regionNames().of(g.c.code) || g.c.name : g.label), h("span", { class: "hall-chip-n" }, String(g.n)))
      )
    );
  };

  const show = (people, total, team) => {
    lastPeople = people;
    if (team) view3d.setTeam(team);
    view3d.setPeople(people);
    const n = Math.max(total ?? people.length, people.length);
    count.textContent = t("hallSeats", { n: Math.min(n, SEATS), cap: SEATS }) + (n > SEATS ? " · " + t("inHall", { n }) : "");
    bar.style.width = Math.min(100, (n / SEATS) * 100) + "%";
    drawGroups(people);
  };

  const refresh = () => {
    if (demoN) return Promise.resolve(show(demoHall(demoN, publicMe()), demoN, demoTeam()));
    return api("GET", "/api/plenary")
      .then((d) => alive && show(d.people, d.count, d.team))
      .catch(() => {});
  };

  // ---- chat rows ----
  const chatRow = (m) => {
    const mine = m.from === state.user.id;
    const row = h("div", { class: "pchat-row" + (mine ? " mine" : "") + (m.org ? " org" : ""), "data-id": m.id },
      h("button", { type: "button", class: "pchat-name", onclick: () => view3d.focus(m.from) && view3d.select(m.from) }, mine ? t("you") : m.name.split(" ")[0]),
      h("span", { class: "pchat-text" }, m.text),
      h("time", { class: "pchat-time" }, new Date(m.at).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" })),
      mine && !admin ? null : h("button", { type: "button", class: "pchat-more", "aria-label": t("hallChatMore"), onclick: () => chatActions(m) }, "⋯"));
    return row;
  };
  const addMessages = (msgs, bubble) => {
    const stick = chatList.scrollHeight - chatList.scrollTop - chatList.clientHeight < 40;
    for (const m of msgs) {
      if (shown.has(m.id)) continue;
      const row = chatRow(m);
      shown.set(m.id, row);
      chatList.append(row);
      if (bubble) view3d.say(m.from, m.text, m.at);
    }
    while (chatList.children.length > 80) {
      const first = chatList.firstElementChild;
      shown.delete(first.dataset.id);
      first.remove();
    }
    chatList.classList.toggle("empty", !chatList.children.length);
    if (stick || bubble === "mine") chatList.scrollTop = chatList.scrollHeight;
  };
  const chatActions = (m) => {
    const back = h("div", { class: "sheet-backdrop", onclick: (e) => e.target === back && close() });
    const close = () => {
      back.classList.remove("show");
      setTimeout(() => back.remove(), 250);
    };
    const report = async (reason) => {
      try {
        await api("POST", "/api/people/" + encodeURIComponent(m.from) + "/report", { reason, conv: "plenary", msgId: m.id });
        toast(t("hallReported"));
      } catch (e) {
        toast(errText(e));
      }
      close();
    };
    back.append(h("div", { class: "sheet", role: "dialog", "aria-modal": "true" },
      h("div", { class: "sheet-grab", "aria-hidden": "true" }),
      h("p", { class: "sheet-sub pchat-quote" }, "“" + m.text + "”"),
      h("div", { class: "sheet-actions" },
        m.from !== state.user.id ? h("button", { type: "button", class: "btn btn-tinted", onclick: () => { close(); openPerson(m.from); } }, t("hallProfile")) : null,
        m.from !== state.user.id ? h("button", { type: "button", class: "btn btn-tinted", onclick: () => report("spam") }, t("hallReportSpam")) : null,
        m.from !== state.user.id ? h("button", { type: "button", class: "btn btn-tinted", onclick: () => report("inappropriate") }, t("hallReportBad")) : null,
        admin ? h("button", { type: "button", class: "btn btn-tinted btn-danger-text", onclick: async () => {
          try {
            await api("POST", "/api/plenary/chat/" + encodeURIComponent(m.id) + "/delete");
            shown.get(m.id)?.remove();
            shown.delete(m.id);
          } catch (e) {
            toast(errText(e));
          }
          close();
        } }, t("hallDelete")) : null,
        h("button", { type: "button", class: "btn", onclick: close }, t("cancel")))));
    document.body.append(back);
    requestAnimationFrame(() => back.classList.add("show"));
  };
  const setChatOn = (on) => {
    chatOn = on;
    chatOff.hidden = on;
    chatInput.disabled = chatSend.disabled = !on && !admin;
    if (chatToggle) chatToggle.textContent = on ? t("hallChatClose") : t("hallChatOpen");
  };
  const toggleChat = async () => {
    try {
      const { settings } = await api("POST", "/api/admin/settings", { plenaryChat: !chatOn });
      setChatOn(settings.plenaryChat !== false);
    } catch (e) {
      toast(errText(e));
    }
  };
  let sending = false;
  const sendChat = async () => {
    const text = chatInput.value.trim();
    if (!text || sending) return;
    if (demoN) {
      chatInput.value = "";
      const m = { id: "demo-" + Date.now(), from: state.user.id, name: state.user.name, text, at: Date.now() };
      addMessages([m], "mine");
      view3d.say(m.from, m.text);
      return;
    }
    sending = true;
    try {
      const { message } = await api("POST", "/api/plenary/chat", { text });
      chatInput.value = "";
      addMessages([message], "mine");
      view3d.say(message.from, message.text, message.at);
    } catch (e) {
      toast(e.code === "chat_off" ? t("hallChatOff") : errText(e));
    } finally {
      sending = false;
    }
  };

  // ---- live: chat, walkers, the screen ----
  let liveTimer = 0;
  let liveFails = 0;
  const live = async () => {
    clearTimeout(liveTimer);
    if (!alive) return;
    if (!demoN && document.visibilityState === "visible" && navigator.onLine) {
      try {
        const d = await api("GET", "/api/plenary/live?since=" + since);
        if (!alive) return;
        liveFails = 0;
        const first = !since;
        since = d.now;
        state.lite = d.lite;
        setChatOn(d.chat);
        view3d.setScreen(d.screen);
        soundBtn.hidden = !view3d.hasVideo();
        view3d.setMoves(d.moves, { jump: first });
        for (const id of d.del || []) {
          shown.get(id)?.remove();
          shown.delete(id);
        }
        addMessages(d.msgs, !first);
      } catch {
        liveFails++;
      }
    }
    // 5 s while the hall is open (15 s in load mode); slower after errors.
    const base = state.lite ? 15000 : 5000;
    liveTimer = setTimeout(live, Math.min(60000, base * 2 ** liveFails) * (0.85 + Math.random() * 0.3));
  };

  chatList.classList.add("empty");
  setChatOn(true);
  if (demoN) {
    view3d.setScreen({ kind: "default", v: 0, caption: "" });
    const sample = [["Zofia", "Cześć wszystkim! 👋"], ["Luca", "Ciao from Italy 🇮🇹"], ["Elif", "Antalya'ya hoş geldiniz!"], ["Jonas", "Where is the coffee?"]];
    addMessages(sample.map(([name, text], i) => ({ id: "s" + i, from: "demo-hall-" + i, name, text, at: Date.now() - (4 - i) * 60000 })), false);
    setTimeout(() => {
      if (!alive) return;
      view3d.setMoves([{ id: "demo-hall-3", x: 2, z: 7.2 }, { id: "demo-hall-8", x: -3, z: 13 }, { id: "demo-hall-12", x: 4.5, z: 15 }]);
      sample.forEach(([, text], i) => setTimeout(() => alive && view3d.say("demo-hall-" + i, text), 600 + i * 900));
    }, 1600);
  }
  refresh().then(live);
  let ticks = 0;
  const timer = setInterval(() => !demoN && document.visibilityState === "visible" && (!state.lite || ++ticks % 4 === 0) && refresh(), 30000);
  const onVis = () => document.visibilityState === "visible" && alive && live();
  document.addEventListener("visibilitychange", onVis);

  // ---- dressing room ----
  function openWardrobe() {
    let look = lookFor(state.user);
    const saved = JSON.stringify(look);
    let view = "front";
    let walkTimer = 0, walkFrame = 0;
    const preview = h("canvas", { class: "wardrobe-preview", width: "180", height: "250", "aria-hidden": "true" });
    const draw = () => drawPreview(preview, look, view, walkTimer ? (walkFrame % 2 ? "walk1" : "walk2") : "stand");
    const body = h("div", { class: "wardrobe-opts" });
    const refreshers = [];
    // A row of picture tiles: the avatar wearing each option.
    const tiles = (title, key, crop, strip = null) => {
      const row = h("div", { class: "wardrobe-row wardrobe-tiles", role: "radiogroup", "aria-label": title });
      const cells = LOOK_OPTIONS[key].map((v) => {
        const c = h("canvas", { class: "wardrobe-thumb", width: "60", height: "60", "aria-hidden": "true" });
        const btn = h("button", { type: "button", role: "radio", class: "wardrobe-tile", "aria-checked": String(look[key] === v), "aria-label": t("look_" + key + "_" + v), onclick: () => set(key, v) },
          c, h("span", {}, t("look_" + key + "_" + v)));
        return { v, c, btn };
      });
      row.append(...cells.map((e) => e.btn));
      refreshers.push(() => {
        if (!row.isConnected || row.closest("[hidden]")) return;
        for (const e of cells) {
          e.btn.setAttribute("aria-checked", String(look[key] === e.v));
          drawThumb(e.c, { ...look, ...strip, [key]: e.v }, crop);
        }
      });
      return h("div", { class: "wardrobe-group" }, h("p", { class: "wardrobe-label" }, title), row);
    };
    // The colour goes in through CSSOM: the CSP (style-src 'self') blocks
    // style="" attributes, which left the swatches blank on the live app.
    const swatchDot = (c) => {
      const el = h("span", { class: "wardrobe-swatch" });
      el.style.background = c;
      return el;
    };
    const swatches = (title, key) => {
      const row = h("div", { class: "wardrobe-row", role: "radiogroup", "aria-label": title });
      const order = SWATCH_ORDER[key] || LOOK_OPTIONS[key].map((_, i) => i);
      const btns = order.map((i, n) => h("button", { type: "button", role: "radio", class: "wardrobe-opt", "aria-checked": String(look[key] === i), "aria-label": title + " " + (n + 1), onclick: () => set(key, i) },
        swatchDot(LOOK_OPTIONS[key][i])));
      row.append(...btns);
      refreshers.push(() => btns.forEach((b, n) => b.setAttribute("aria-checked", String(look[key] === order[n]))));
      return h("div", { class: "wardrobe-group" }, h("p", { class: "wardrobe-label" }, title), row);
    };
    const update = () => {
      draw();
      refreshers.forEach((f) => f());
    };
    const set = (key, v) => {
      look = { ...look, [key]: v };
      update();
    };
    const panes = {
      outfit: h("div", { class: "wardrobe-pane" },
        tiles(t("lookTop"), "top", "upper"),
        swatches(t("lookColor"), "color"),
        tiles(t("lookBottom"), "bottom", "legs"),
        swatches(t("lookPants"), "pants"),
        swatches(t("lookShoes"), "shoes"),
        tiles(t("lookBuild"), "build", "full")),
      face: h("div", { class: "wardrobe-pane" },
        tiles(t("lookHair"), "hair", "head", { acc: "none", beard: "none" }),
        swatches(t("lookHairColor"), "hc"),
        tiles(t("lookFace"), "face", "head"),
        tiles(t("lookBeard"), "beard", "head"),
        swatches(t("lookSkin"), "skin"),
        swatches(t("lookEye"), "eye")),
      acc: h("div", { class: "wardrobe-pane" },
        tiles(t("lookAcc"), "acc", "head"),
        tiles(t("lookExtra"), "extra", "upper", { acc: "none" })),
    };
    const tabKeys = [["outfit", t("lookTabOutfit")], ["face", t("lookTabFace")], ["acc", t("lookTabAcc")]];
    const tabBtns = tabKeys.map(([k, label]) => h("button", { type: "button", role: "tab", "aria-selected": String(k === "outfit"), onclick: () => tab(k) }, label));
    const tab = (k) => {
      tabKeys.forEach(([kk], i) => {
        tabBtns[i].setAttribute("aria-selected", String(kk === k));
        tabBtns[i].classList.toggle("on", kk === k);
        panes[kk].hidden = kk !== k;
      });
      update();
    };
    body.append(h("div", { class: "segmented wardrobe-tabs", role: "tablist" }, ...tabBtns), ...Object.values(panes));
    const back = h("div", { class: "sheet-backdrop", onclick: (e) => e.target === back && close() });
    const close = () => {
      clearInterval(walkTimer);
      back.classList.remove("show");
      setTimeout(() => back.remove(), 250);
    };
    const save = h("button", { type: "button", class: "btn btn-filled", onclick: async () => {
      save.disabled = true;
      try {
        const { user } = await api("PATCH", "/api/me", { look });
        state.user = { ...state.user, ...user };
        toast(t("lookSaved"));
        close();
        refresh();
      } catch (e) {
        toast(errText(e));
      } finally {
        save.disabled = false;
      }
    } }, t("save"));
    const walkBtn = h("button", { type: "button", class: "wardrobe-tool", "aria-pressed": "false", onclick: () => {
      if (walkTimer) {
        clearInterval(walkTimer);
        walkTimer = 0;
      } else {
        walkTimer = setInterval(() => { walkFrame++; draw(); }, 260);
      }
      walkBtn.setAttribute("aria-pressed", String(!!walkTimer));
      draw();
    } }, h("span", { "aria-hidden": "true" }, "🚶"), t("lookWalk"));
    const tools = h("div", { class: "wardrobe-tools" },
      h("button", { type: "button", class: "wardrobe-tool", onclick: () => { view = view === "front" ? "back" : "front"; draw(); } }, h("span", { "aria-hidden": "true" }, "↻"), t("lookTurn")),
      walkBtn,
      h("button", { type: "button", class: "wardrobe-tool", onclick: () => { look = normalize(randomLook()); update(); } }, h("span", { "aria-hidden": "true" }, "🎲"), t("lookRandom")),
      h("button", { type: "button", class: "wardrobe-tool", onclick: () => { look = normalize(JSON.parse(saved)); update(); } }, h("span", { "aria-hidden": "true" }, "⟲"), t("lookUndo")));
    back.append(h("div", { class: "sheet wardrobe", role: "dialog", "aria-modal": "true", "aria-label": t("hallDress") },
      h("div", { class: "sheet-grab", "aria-hidden": "true" }),
      h("h2", { class: "sheet-name" }, t("hallDress")),
      h("div", { class: "wardrobe-stage" }, preview, tools),
      body,
      h("div", { class: "sheet-actions wardrobe-actions" }, save, h("button", { type: "button", class: "btn", onclick: close }, t("cancel")))));
    document.body.append(back);
    requestAnimationFrame(() => {
      back.classList.add("show");
      tab("outfit");
    });
  }

  // ---- organizers: what the big screen shows ----
  function openScreenEditor() {
    let kind = "default";
    let image = "";
    const file = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp", class: "pfile", id: "scr-file" });
    const thumb = h("img", { class: "screen-thumb", alt: "" });
    thumb.hidden = true;
    const url = h("input", { type: "url", class: "pfield", placeholder: "https://…/video.mp4", inputmode: "url", autocomplete: "off" });
    const caption = h("input", { type: "text", class: "pfield", maxlength: "80", placeholder: t("screenCaption") });
    const kinds = [["default", t("screenDefault")], ["image", t("screenImage")], ["video", t("screenVideo")]];
    const seg = h("div", { class: "segmented", role: "radiogroup" });
    const imgBox = h("div", { class: "screen-pane" }, h("label", { class: "btn btn-tinted", for: "scr-file" }, t("screenPick")), thumb);
    const vidBox = h("div", { class: "screen-pane" }, url, h("p", { class: "fineprint" }, t("screenVideoHint")));
    const sync = () => {
      for (const b of seg.children) {
        b.setAttribute("aria-checked", String(b.dataset.k === kind));
        b.classList.toggle("on", b.dataset.k === kind);
      }
      imgBox.hidden = kind !== "image";
      vidBox.hidden = kind !== "video";
    };
    for (const [k, label] of kinds) seg.append(h("button", { type: "button", role: "radio", "data-k": k, onclick: () => { kind = k; sync(); } }, label));
    file.addEventListener("change", async () => {
      const f = file.files?.[0];
      if (!f) return;
      try {
        image = await screenDataUrl(f);
        thumb.src = image;
        thumb.hidden = false;
      } catch {
        toast(t("screenBadImage"));
      }
    });
    const back = h("div", { class: "sheet-backdrop", onclick: (e) => e.target === back && close() });
    const close = () => {
      back.classList.remove("show");
      setTimeout(() => back.remove(), 250);
    };
    const save = h("button", { type: "button", class: "btn btn-filled", onclick: async () => {
      if (kind === "image" && !image) return toast(t("screenPick"));
      save.disabled = true;
      try {
        const { screen: sc } = await api("POST", "/api/plenary/screen", { kind, image: kind === "image" ? image : undefined, url: kind === "video" ? url.value.trim() : undefined, caption: caption.value.trim() });
        view3d.setScreen(sc);
        soundBtn.hidden = !view3d.hasVideo();
        toast(t("screenSaved"));
        close();
      } catch (e) {
        toast(e.code === "bad_video" ? t("screenVideoHint") : errText(e));
      } finally {
        save.disabled = false;
      }
    } }, t("save"));
    sync();
    back.append(h("div", { class: "sheet", role: "dialog", "aria-modal": "true", "aria-label": t("hallScreen") },
      h("div", { class: "sheet-grab", "aria-hidden": "true" }),
      h("h2", { class: "sheet-name" }, t("hallScreen")),
      h("p", { class: "sheet-sub" }, t("screenIntro")),
      seg, file, imgBox, vidBox, caption,
      h("div", { class: "sheet-actions" }, save, h("button", { type: "button", class: "btn", onclick: close }, t("cancel")))));
    document.body.append(back);
    requestAnimationFrame(() => back.classList.add("show"));
  }

  return () => {
    alive = false;
    clearInterval(timer);
    clearTimeout(liveTimer);
    clearTimeout(moveTimer);
    document.removeEventListener("visibilitychange", onVis);
    view3d.destroy();
  };
}

// A photo for the big screen: 16:9-ish, at most 1600 px wide, JPEG.
async function screenDataUrl(file) {
  let src;
  try {
    src = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    src = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }
  const k = Math.min(1, 1600 / src.width, 900 / src.height);
  const c = document.createElement("canvas");
  c.width = Math.round(src.width * k);
  c.height = Math.round(src.height * k);
  c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
  for (const q of [0.82, 0.7, 0.55]) {
    const out = c.toDataURL("image/jpeg", q);
    if (out.length < 760 * 1024) return out;
  }
  throw new Error("too_big");
}

const demoTeam = () => ["Dilan Duran", "Mehmet Ali Daşgın", "Esra Karatepe", "Ece Menekşe", "Elif Kurnaz", "Dinçer Kurnaz", "Ayşe Y.", "Can T.", "Deniz A.", "Selin K.", "Mert Ö.", "Zeynep B."].map((name, i) => ({ id: "cc-demo-" + i, uid: "", name, role: i ? "CC" : "CCP", photo: "" }));

// A short tip shown the first time only.
function toastOnce(key) {
  try {
    if (localStorage.getItem("tip:" + key)) return;
    localStorage.setItem("tip:" + key, "1");
  } catch {}
  toast(t(key));
}
const publicMe = () => ({ id: state.user.id, name: state.user.name, entity: state.user.entity || "", lang: state.user.lang, photo: state.user.photo || "" });

// ------------------------------------------------------------------ live stream

// Vercel functions can't keep a connection open, so the app asks the
// server for news while it is on screen: every 4 s inside an open chat,
// where speed matters, 10 s on the chat list and 30 s elsewhere, so a
// crowd of thousands stays cheap.
// A little jitter keeps phones from asking in lockstep, and failures back
// off (up to a minute) instead of hammering a struggling server.
const POLL_FAST_MS = 4000;
const POLL_LIST_MS = 10000;
const POLL_SLOW_MS = 30000;
let pollTimer = null;
let syncSince = 0;
let pollFails = 0;
// Load mode (switched on by an organizer when the venue is packed): every
// phone asks less often until it is switched off again.
const POLL_LITE = { fast: 10000, list: 30000, slow: 60000 };
const pollDelay = () => {
  const path = here();
  const chat = path.startsWith("/messages/") && path !== "/messages/new";
  const list = !chat && path.startsWith("/messages");
  const base = state.lite ? (chat ? POLL_LITE.fast : list ? POLL_LITE.list : POLL_LITE.slow) : chat ? POLL_FAST_MS : list ? POLL_LIST_MS : POLL_SLOW_MS;
  const ms = pollFails ? Math.min(60000, base * 2 ** pollFails) : base;
  return Math.round(ms * (0.85 + Math.random() * 0.3));
};

async function poll() {
  clearTimeout(pollTimer);
  if (!state.user) return;
  if (document.visibilityState === "visible" && navigator.onLine) {
    try {
      const d = await api("GET", "/api/sync?since=" + syncSince);
      pollFails = 0;
      syncSince = d.now;
      // Something changed on the server: forget the phone's copies it touches.
      if (d.agenda || d.announce) markFresh(d.now);
      if (d.agenda) dropCopies("/api/agenda");
      if (d.users) dropCopies("/api/people", "/api/team", "/api/world", "/api/transfers");
      if (d.matches?.length) dropCopies("/api/meet/matches", "/api/world", "/api/recap");
      if (d.quest) dropCopies("/api/quest", "/api/recap");
      if (d.approvals) dropCopies("/api/approvals");
      if (d.transfer) dropCopies("/api/transfers");
      if (d.request) dropCopies("/api/requests");
      if (typeof d.lite === "boolean" && d.lite !== !!state.lite) {
        state.lite = d.lite;
        window.dispatchEvent(new Event("lite-changed"));
      }
      // New messages update the cached conversation list in place. Asking
      // the server for the whole list again would mean every open phone
      // calls /api/conversations each time someone writes in General.
      let refreshList = false;
      let touched = false;
      for (const m of d.messages) {
        window.dispatchEvent(new CustomEvent("chat-message", { detail: m }));
        const viewing = here() === "/messages/" + encodeURIComponent(m.conv) || here() === "/messages/" + m.conv;
        if (viewing || m.from === state.user?.id) continue;
        const c = state.conversations?.find((x) => x.id === m.conv);
        if (!c) {
          refreshList = true;
          continue;
        }
        if (!c.last || c.last.id !== m.id) {
          c.last = m;
          c.unread += 1;
          touched = true;
        }
      }
      if (touched && !refreshList) {
        state.conversations.sort((a, b) => (a.id === "general" ? -1 : b.id === "general" ? 1 : (b.last?.at || 0) - (a.last?.at || 0)));
        state.unread = state.conversations.reduce((n, c) => n + c.unread, 0);
        updateBadge();
        window.dispatchEvent(new Event("conversations-updated"));
      }
      for (const peer of d.matches || []) toast(t("matchText", { name: peer.name }));
      if (d.announce) {
        state.announcements = null;
        window.dispatchEvent(new Event("announcements-updated"));
        if (here() !== "/info") toast(t("newAnnouncementToast"));
      }
      for (const r of d.removed || []) window.dispatchEvent(new CustomEvent("chat-removed", { detail: r }));
      if (d.users) window.dispatchEvent(new Event("admin-updated"));
      if (d.report) {
        window.dispatchEvent(new Event("admin-updated"));
        if (!here().startsWith("/admin/reports")) toast(adminText("newReportToast"));
      }
      if (d.signup && !here().startsWith("/admin")) toast(adminText("newSignupToast"));
      if (d.approvals) window.dispatchEvent(new CustomEvent("approvals-updated", { detail: d.approvals }));
      if (d.quest) window.dispatchEvent(new Event("quest-updated"));
      if (d.transfer) window.dispatchEvent(new Event("transfer-updated"));
      if (d.request) {
        window.dispatchEvent(new Event("requests-updated"));
        if (here() !== "/requests") toast(t("requestToast"));
      }
      if (refreshList) refreshConversations().then(() => window.dispatchEvent(new Event("conversations-updated"))).catch(() => {});
      if (d.agenda) {
        await loadAgenda(true);
        window.dispatchEvent(new Event("agenda-updated"));
        if (d.agendaChange && here().startsWith("/agenda")) toast(t("updatedLive"));
      }
    } catch (e) {
      pollFails = Math.min(pollFails + 1, 4);
      if (e.status === 401) {
        dropCopies();
        state.user = null;
        return go("/welcome", { replace: true });
      }
      // Suspended while using the app: show the status screen.
      if (e.code === "not_approved") {
        const me = await api("GET", "/api/me").catch(() => null);
        if (me?.user) state.user = me.user;
        return render();
      }
    }
  }
  pollTimer = setTimeout(poll, pollDelay());
}

function startStream() {
  syncSince = Date.now();
  poll();
}

function stopStream() {
  clearTimeout(pollTimer);
  pollTimer = null;
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && state.user) poll();
});

// ------------------------------------------------------------------ profile

function applyTheme(pref) {
  if (pref === "light" || pref === "dark") document.documentElement.dataset.theme = pref;
  else delete document.documentElement.dataset.theme;
  const meta = document.querySelector('meta[name="theme-color"]:not([media])');
  if (meta) meta.content = currentTheme() === "dark" ? "#0c0c0c" : "#f7e5d0";
  window.dispatchEvent(new Event("theme-changed"));
}

function getThemePref() {
  try {
    return localStorage.getItem("theme") || "system";
  } catch {
    return "system";
  }
}

// Square JPEG made on the phone, so uploads stay small (about 20-40 KB).
async function photoDataUrl(file) {
  let src;
  try {
    src = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    src = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }
  const w = src.width, hgt = src.height, side = Math.min(w, hgt);
  const c = document.createElement("canvas");
  c.width = c.height = 320;
  c.getContext("2d").drawImage(src, (w - side) / 2, (hgt - side) / 2, side, side, 0, 0, 320, 320);
  return c.toDataURL("image/jpeg", 0.82);
}

// Photo, short intro and visibility for the Meet tab.
function meetProfile(u) {
  const save = async (patch) => {
    try {
      const { user } = await api("PATCH", "/api/me", patch);
      state.user = user;
      saveUser(user);
      const big = document.querySelector(".profile-head .avatar");
      if (big) big.replaceWith(avatar(user, "avatar-lg"));
      drawPhoto();
      toast(t("saved"));
    } catch (err) {
      toast(errText(err));
    }
  };
  const fileIn = h("input", { type: "file", accept: "image/*", hidden: true });
  fileIn.addEventListener("change", async () => {
    const f = fileIn.files?.[0];
    fileIn.value = "";
    if (!f) return;
    try {
      await save({ photo: await photoDataUrl(f) });
    } catch {
      toast(t("err_bad_photo"));
    }
  });
  const photoRow = h("div", { class: "photo-row" });
  const drawPhoto = () =>
    photoRow.replaceChildren(
      avatar(state.user, "avatar-lg"),
      h("div", { class: "photo-actions" },
        h("button", { type: "button", class: "btn btn-tinted", onclick: () => fileIn.click() }, state.user.photo ? t("changePhoto") : t("choosePhoto")),
        state.user.photo ? h("button", { type: "button", class: "link-btn destructive", onclick: () => save({ photo: "" }) }, t("removePhoto")) : null),
      fileIn
    );
  drawPhoto();
  const bio = h("textarea", { rows: 3, maxlength: 160, placeholder: t("bioPlaceholder"), "aria-label": t("bio") }, u.bio || "");
  const bioSave = h("button", { type: "button", class: "btn btn-filled", hidden: true, onclick: () => { save({ bio: bio.value }); bioSave.hidden = true; } }, t("save"));
  bio.addEventListener("input", () => (bioSave.hidden = bio.value.trim() === (state.user.bio || "")));
  const sw = h("input", { type: "checkbox", class: "switch", role: "switch", "aria-label": t("showInMeet") });
  sw.checked = u.meet !== false;
  sw.addEventListener("change", () => save({ meet: sw.checked }));
  return h(
    "div",
    {},
    h("h2", { class: "group-header" }, t("meetProfile")),
    h(
      "div",
      { class: "group" },
      h("div", { class: "field field-stack" }, h("span", { class: "field-label" }, t("photo")), photoRow, h("span", { class: "row-label" }, t("photoHint"))),
      h("label", { class: "field field-stack" }, h("span", { class: "field-label" }, t("bio")), bio),
      h("label", { class: "field switch-row" }, h("span", { class: "field-label" }, t("showInMeet")), sw)
    ),
    bioSave,
    h("p", { class: "group-footer" }, t("meetProfileHint"))
  );
}

function viewProfile(screen) {
  const u = state.user;
  const nameIn = h("input", { type: "text", value: u.name, maxlength: 60, autocomplete: "name", "aria-label": t("name") });
  const entityIn = h("input", { type: "text", value: u.entity, maxlength: 60, placeholder: t("entityHint"), "aria-label": t("entity") });
  const posIn = positionSelect(u.position || "");
  const phoneIn = h("input", { type: "tel", value: u.phone || "", maxlength: 24, autocomplete: "tel", placeholder: t("phoneHint"), "aria-label": t("phone") });
  const shareIn = h("input", { type: "checkbox", class: "switch", role: "switch", "aria-label": t("sharePhone") });
  shareIn.checked = !!u.sharePhone;
  const titleIn = u.role === "admin" ? h("input", { type: "text", value: u.title || "", maxlength: 40, placeholder: t("teamTitleHint"), "aria-label": t("teamTitle") }) : null;
  const saveBtn = h("button", { type: "submit", class: "btn btn-filled", hidden: true }, t("save"));
  const dirty = () =>
    (saveBtn.hidden =
      nameIn.value.trim() === u.name && entityIn.value.trim() === u.entity && posIn.value === (u.position || "") && phoneIn.value.trim() === (u.phone || "") && shareIn.checked === !!u.sharePhone && (!titleIn || titleIn.value.trim() === (u.title || "")));
  for (const el of [nameIn, entityIn, posIn, phoneIn, titleIn]) el?.addEventListener("input", dirty);
  posIn.addEventListener("change", dirty);
  shareIn.addEventListener("change", dirty);

  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let installRow;
  if (standalone) installRow = h("div", { class: "row" }, icon("share", "row-icon"), h("span", { class: "row-text" }, h("span", { class: "row-value" }, t("installed"))));
  else if (state.installPrompt)
    installRow = h("button", { type: "button", class: "row row-action", onclick: async () => {
      state.installPrompt.prompt();
      await state.installPrompt.userChoice;
      state.installPrompt = null;
      render();
    } }, icon("share", "row-icon"), h("span", { class: "row-text" }, h("span", { class: "row-value tint" }, t("install"))));
  else installRow = h("div", { class: "row" }, icon("share", "row-icon"), h("span", { class: "row-text" }, h("span", { class: "row-value" }, t("install")), h("span", { class: "row-label" }, ios ? t("installHelpIos") : t("installHelpOther"))));

  screen.append(
    largeTitle(t("tabProfile")),
    h(
      "div",
      { class: "profile-head" },
      avatar(u, "avatar-lg"),
      h("div", {}, h("p", { class: "profile-name" }, u.name), h("p", { class: "profile-sub" }, u.email), u.role === "admin" ? h("span", { class: "status status-admin" }, t("organizer")) : null)
    ),
    u.role === "admin"
      ? h("a", { href: "/admin", "data-link": true, class: "admin-entry" }, icon("shield"), h("span", { class: "row-text" }, h("span", { class: "admin-entry-title" }, adminText("adminTitle")), h("span", { class: "admin-entry-sub" }, adminText("adminTile"))), icon("chevron"))
      : "", // screen.append() would print null as text
    h(
      "form",
      {
        onsubmit: async (e) => {
          e.preventDefault();
          try {
            const { user } = await api("PATCH", "/api/me", { name: nameIn.value, entity: entityIn.value, position: posIn.value, phone: phoneIn.value, sharePhone: shareIn.checked, ...(titleIn ? { title: titleIn.value } : {}) });
            state.user = user;
            saveUser(user);
            toast(t("saved"));
            render();
          } catch (err) {
            toast(errText(err));
          }
        },
      },
      h("h2", { class: "group-header" }, t("account")),
      h(
        "div",
        { class: "group" },
        h("label", { class: "field" }, h("span", { class: "field-label" }, t("name")), nameIn),
        h("label", { class: "field" }, h("span", { class: "field-label" }, t("entity")), entityIn),
        h("label", { class: "field" }, h("span", { class: "field-label" }, t("position")), posIn),
        titleIn ? h("label", { class: "field" }, h("span", { class: "field-label" }, t("teamTitle")), titleIn) : null,
        h("label", { class: "field" }, h("span", { class: "field-label" }, t("phone")), phoneIn),
        h("label", { class: "field switch-row" }, h("span", { class: "field-label" }, t("sharePhone")), shareIn)
      ),
      h("p", { class: "group-footer" }, t("sharePhoneHint")),
      saveBtn
    ),
    h("div", { class: "group group-spaced" },
      h("a", { href: "/card", "data-link": true, class: "row" }, icon("qr", "row-icon"), h("span", { class: "row-text" }, h("span", { class: "row-value" }, ct("myCard")), h("span", { class: "row-label" }, ct("cardTile"))), icon("chevron", "row-chevron")),
      h("a", { href: "/contacts", "data-link": true, class: "row" }, icon("people", "row-icon"), h("span", { class: "row-text" }, h("span", { class: "row-value" }, ct("contacts"))), icon("chevron", "row-chevron"))),
    meetProfile(u),
    h("h2", { class: "group-header" }, t("language")),
    h(
      "div",
      { class: "group" },
      h(
        "div",
        { class: "field field-stack" },
        segmented(LANGS.map((l) => [l.code, l.label]), u.lang, async (lang) => {
          try {
            const { user } = await api("PATCH", "/api/me", { lang });
            state.user = user;
            saveUser(user);
            setLang(lang);
            state.agenda = null;
            state.conversations = null;
            render();
          } catch (err) {
            toast(errText(err));
          }
        }, t("language"))
      )
    ),
    h("p", { class: "group-footer" }, t("languageHint")),
    h("h2", { class: "group-header" }, t("appearance")),
    h(
      "div",
      { class: "group" },
      h(
        "div",
        { class: "field field-stack" },
        segmented([["system", t("appearance_system")], ["light", t("appearance_light")], ["dark", t("appearance_dark")]], getThemePref(), (v) => {
          try {
            localStorage.setItem("theme", v);
          } catch {}
          applyTheme(v);
        }, t("appearance"))
      )
    ),
    notificationSettings(),
    ...SECURITY.profileGroup(),
    ...contactGroup(),
    h("div", { class: "group group-spaced" }, installRow),
    h("p", { class: "group-footer" }, t("offlineReady")),
    h(
      "div",
      { class: "group group-spaced" },
      h(
        "button",
        {
          type: "button",
          class: "row row-action row-destructive",
          onclick: () => signOut(),
        },
        h("span", { class: "row-text" }, h("span", { class: "row-value" }, t("logout")))
      )
    ),
    h("p", { class: "fineprint center" }, "EUROXPRO'27 · AIESEC in Türkiye")
  );
}

// Organisers' inbox for general questions and merch bookings. Gmail because
// euroxpro27.com is not registered; change it here if a domain is bought.
const CONTACT_EMAIL = "euroxpro27@gmail.com";
function contactGroup() {
  const mail = (subject) => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;
  return [
    h("h2", { class: "group-header" }, t("contactTitle")),
    h("div", { class: "group" },
      h("a", { href: mail("EUROXPRO'27"), class: "row row-action" }, icon("mail", "row-icon"), h("span", { class: "row-text" }, h("span", { class: "row-value" }, t("contactOrganisers")), h("span", { class: "row-label" }, CONTACT_EMAIL))),
      h("a", { href: mail("EUROXPRO'27 merch booking"), class: "row row-action" }, icon("bag", "row-icon"), h("span", { class: "row-text" }, h("span", { class: "row-value" }, t("contactMerch")), h("span", { class: "row-label" }, CONTACT_EMAIL)))),
    h("p", { class: "group-footer" }, t("contactMerchHint")),
  ];
}

// ------------------------------------------------------------------ celebrations
// Confetti and a short buzz for matches, quest check-ins and rewards.
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function celebrate({ buzz = true } = {}) {
  if (buzz) try { navigator.vibrate?.([25, 40, 70]); } catch {}
  if (reduceMotion()) return;
  const c = h("canvas", { class: "confetti", "aria-hidden": "true" });
  document.body.append(c);
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = (c.width = innerWidth * dpr), H = (c.height = innerHeight * dpr);
  const ctx = c.getContext("2d");
  const colors = ["#720000", "#8E1212", "#ECD2B2", "#F7E5D0", "#0C0C0C", "#FBFAF4"];
  const parts = Array.from({ length: 140 }, (_, i) => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.2,
    y: H * 0.42,
    vx: (Math.random() - 0.5) * 22 * dpr,
    vy: (-14 - Math.random() * 16) * dpr,
    r: (4 + Math.random() * 5) * dpr,
    a: Math.random() * Math.PI,
    va: (Math.random() - 0.5) * 0.4,
    c: colors[i % colors.length],
    round: Math.random() < 0.3,
  }));
  const t0 = performance.now();
  const frame = (now) => {
    const k = (now - t0) / 1000;
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.vy += 0.55 * dpr;
      p.vx *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.a += p.va;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, k - 1.6));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      ctx.fillStyle = p.c;
      if (p.round) {
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else ctx.fillRect(-p.r / 2, -p.r, p.r, p.r * 2);
      ctx.restore();
    }
    if (k < 2.6) requestAnimationFrame(frame);
    else c.remove();
  };
  requestAnimationFrame(frame);
}

// Count a number up to its value (big totals, points).
function countUp(el, to, ms = 900) {
  const from = Number(el.dataset.n || 0);
  el.dataset.n = to;
  if (reduceMotion() || from === to) return (el.textContent = fmtNum(to));
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmtNum(Math.round(from + (to - from) * e));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const fmtNum = (n) => Number(n).toLocaleString(locale());

// Each script is fetched once; later callers wait for the same load.
const scriptLoads = new Map();
function loadScript(src) {
  if (!scriptLoads.has(src))
    scriptLoads.set(src, new Promise((resolve, reject) => {
      const s = h("script", { src });
      s.onload = resolve;
      s.onerror = () => {
        scriptLoads.delete(src);
        s.remove();
        reject(new Error("load"));
      };
      document.head.append(s);
    }));
  return scriptLoads.get(src);
}
function loadLeaflet() {
  // Before app.css, so the app's own map styles still win.
  if (!document.querySelector('link[href="/vendor/leaflet/leaflet.css"]'))
    document.head.insertBefore(h("link", { rel: "stylesheet", href: "/vendor/leaflet/leaflet.css" }), document.querySelector('link[href="/app.css"]'));
  return loadScript("/vendor/leaflet/leaflet.js");
}

// ------------------------------------------------------------------ effects
// Decorative motion only: every effect starts from content that is already
// visible, and none of it runs with reduced motion.

// Soft cream light drifting up through the home photo, like evening dust over
// the sea. Small canvas, ~30 fps, paused when off screen or in the background.
function ambientLight(host) {
  if (reduceMotion()) return () => {};
  const c = h("canvas", { class: "ambient", "aria-hidden": "true" });
  host.insertBefore(c, host.querySelector(".hero-top"));
  const x = c.getContext("2d");
  if (!x) return () => c.remove();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = 0, hgt = 0, raf = 0, visible = true, last = 0;
  const N = 26;
  const dots = [];
  const size = () => {
    const was = w;
    w = host.clientWidth;
    hgt = host.clientHeight;
    c.width = Math.round(w * dpr);
    c.height = Math.round(hgt * dpr);
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!was && w) dots.forEach((d) => spawn(d, true));
  };
  const spawn = (d, anywhere) => {
    d.x = Math.random() * w;
    d.y = anywhere ? Math.random() * hgt : hgt + 10;
    d.r = 0.8 + Math.random() * 2.4;
    d.v = 0.12 + Math.random() * 0.35;
    d.sway = Math.random() * Math.PI * 2;
    d.a = 0.25 + Math.random() * 0.55;
    d.tw = 0.6 + Math.random() * 1.6;
    return d;
  };
  size();
  for (let i = 0; i < N; i++) dots.push(spawn({}, true));
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    if (now - last < 32) return;
    last = now;
    if (!w || !hgt) return;
    x.clearRect(0, 0, w, hgt);
    for (const d of dots) {
      d.y -= d.v;
      d.sway += 0.012;
      const px = d.x + Math.sin(d.sway) * 8;
      if (d.y < -10) spawn(d);
      const fade = Math.min(1, d.y / (hgt * 0.35)) * (0.55 + 0.45 * Math.sin(now / 1000 * d.tw + d.sway));
      const g = x.createRadialGradient(px, d.y, 0, px, d.y, d.r * 4);
      g.addColorStop(0, `rgba(247, 229, 208, ${Math.max(0, Math.min(1, d.a * fade)).toFixed(3)})`);
      g.addColorStop(1, "rgba(247, 229, 208, 0)");
      x.fillStyle = g;
      x.beginPath();
      x.arc(px, d.y, d.r * 4, 0, Math.PI * 2);
      x.fill();
    }
  };
  const run = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    run();
  });
  io.observe(host);
  const ro = new ResizeObserver(size);
  ro.observe(host);
  document.addEventListener("visibilitychange", run);
  run();
  return () => {
    cancelAnimationFrame(raf);
    io.disconnect();
    ro.disconnect();
    document.removeEventListener("visibilitychange", run);
  };
}

// Lists and cards below the fold rise into place as you scroll to them.
// Only things that start off screen are touched; they become visible the
// moment they enter the viewport, with or without the transition.
const REVEAL = ".group, .product, .trail-stop, .league-row, .res-card, .team-card, .appr-card, .place-card, .race-row";
const revealIO =
  "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries) => {
          let k = 0;
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            e.target.style.transitionDelay = Math.min(k++, 5) * 55 + "ms";
            e.target.classList.add("rv-in");
            revealIO.unobserve(e.target);
          }
        },
        { rootMargin: "0px 0px -6% 0px" }
      )
    : null;
function revealScan(scope) {
  if (!revealIO || reduceMotion()) return;
  const fold = window.innerHeight;
  for (const el of scope.querySelectorAll(REVEAL)) {
    if (el.dataset.rv) continue;
    el.dataset.rv = "1";
    if (el.closest(".rv:not(.rv-in)")) continue; // a parent already reveals it
    if (el.getBoundingClientRect().top < fold) continue;
    el.classList.add("rv");
    revealIO.observe(el);
  }
}
if (revealIO) {
  let queued = 0;
  new MutationObserver(() => {
    if (queued) return;
    queued = requestAnimationFrame(() => {
      queued = 0;
      revealScan(root);
    });
  }).observe(root, { childList: true, subtree: true });
}

// A soft ripple from where you tap a button.
document.addEventListener("pointerdown", (e) => {
  const b = e.target.closest?.(".btn, .swipe-btn");
  if (!b || b.disabled || reduceMotion()) return;
  const r = b.getBoundingClientRect();
  const d = Math.max(r.width, r.height) * 2.2;
  const dot = h("span", { class: "ripple", "aria-hidden": "true" });
  dot.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  b.append(dot);
  setTimeout(() => dot.remove(), 700);
});

// Little hearts fly out of the like button.
function heartBurst(from) {
  if (reduceMotion() || !from) return;
  const r = from.getBoundingClientRect();
  const layer = h("div", { class: "burst", "aria-hidden": "true" });
  layer.style.left = r.left + r.width / 2 + "px";
  layer.style.top = r.top + r.height / 2 + "px";
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * 2 * i) / 12 + Math.random() * 0.4;
    const dist = 50 + Math.random() * 50;
    const p = h("span", { class: "burst-heart", html: ICON.heart });
    p.style.setProperty("--dx", Math.cos(a) * dist + "px");
    p.style.setProperty("--dy", Math.sin(a) * dist - 30 + "px");
    p.style.setProperty("--s", (0.5 + Math.random() * 0.7).toFixed(2));
    p.style.setProperty("--rot", (Math.random() * 60 - 30).toFixed(0) + "deg");
    p.style.color = i % 3 === 0 ? "#ecd2b2" : i % 3 === 1 ? "#8e1212" : "#720000";
    layer.append(p);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 1000);
}

// A number that counts up to its value (shows the value straight away if motion is off).
function numSpan(cls, n, suffix = "") {
  const el = h("span", { class: cls });
  const inner = h("span", {}, fmtNum(n));
  el.append(inner, suffix);
  countUp(inner, n, 800);
  return el;
}

// ------------------------------------------------------------------ sunset theme
// In the evening (Antalya time) the palette takes a warmer evening tone.
function sunsetNow() {
  const d = new Date(nowMs() + TZ_OFFSET);
  const m = d.getUTCHours() * 60 + d.getUTCMinutes();
  return m >= 17 * 60 && m < 21 * 60;
}
function applySunset() {
  const on = sunsetNow();
  document.documentElement.classList.toggle("sunset", on);
}
applySunset();
setInterval(applySunset, 60000);

// ------------------------------------------------------------------ explorer quest
function stationCodeFrom(text) {
  const s = String(text || "").trim();
  const m = s.match(/\/q\/([A-Za-z0-9]{4,12})/);
  return (m ? m[1] : s).toUpperCase().replace(/[^A-Z0-9]/g, "");
}

async function questCheckin(code) {
  try {
    const r = await api("POST", "/api/quest/checkin", { code });
    if (r.fresh) {
      celebrate();
      toast(t("questGot", { pts: r.station.pts, name: r.station.name }));
    } else toast(t("questAlready", { name: r.station.name }));
    if (r.all) setTimeout(() => toast(t("questAll")), 2800);
    window.dispatchEvent(new Event("quest-updated"));
    return r;
  } catch (err) {
    toast(err.code === "bad_code" ? t("questBadCode") : errText(err));
    return null;
  }
}

// Camera scanner: the browser's own detector where there is one (Android
// Chrome), otherwise the bundled jsQR (iPhone).
function openScanner(onCode, pick = stationCodeFrom, hint = t("scanHint"), noCamera = t("scanNoCamera")) {
  const video = h("video", { playsinline: true, muted: true, autoplay: true });
  const status = h("p", { class: "scan-status" }, hint);
  let stream = null, raf = 0, done = false;
  const close = () => {
    done = true;
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach((tr) => tr.stop());
    ov.remove();
  };
  const ov = h(
    "div",
    { class: "scanner", role: "dialog", "aria-modal": "true", "aria-label": t("scanTitle") },
    video,
    h("div", { class: "scan-frame" }),
    h("div", { class: "scan-top" }, h("button", { type: "button", class: "icon-btn scan-x", "aria-label": t("close"), onclick: close }, icon("xmark"))),
    status
  );
  document.body.append(ov);
  (async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    } catch {
      status.textContent = noCamera;
      return;
    }
    if (done) return close();
    video.srcObject = stream;
    await video.play().catch(() => {});
    let detect;
    if ("BarcodeDetector" in window) {
      try {
        const bd = new BarcodeDetector({ formats: ["qr_code"] });
        detect = async () => (await bd.detect(video))[0]?.rawValue;
      } catch {}
    }
    if (!detect) {
      await loadScript("/vendor/qr/jsQR.js");
      const cv = document.createElement("canvas");
      const cx = cv.getContext("2d", { willReadFrequently: true });
      detect = async () => {
        const w = video.videoWidth, hh = video.videoHeight;
        if (!w) return null;
        const s = Math.min(1, 640 / w);
        cv.width = w * s;
        cv.height = hh * s;
        cx.drawImage(video, 0, 0, cv.width, cv.height);
        const img = cx.getImageData(0, 0, cv.width, cv.height);
        return window.jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" })?.data;
      };
    }
    let last = 0;
    const loop = async (now) => {
      if (done) return;
      if (now - last > 180) {
        last = now;
        const v = await detect().catch(() => null);
        const code = v ? pick(v) : null;
        if (code) {
          close();
          return onCode(code);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  })();
}

function viewQuest(screen) {
  const admin = state.user.role === "admin";
  const head = h("section", { class: "quest-head" });
  const body = h("div", {}, h("div", { class: "loading" }));
  const codeIn = h("input", { type: "text", maxlength: 12, placeholder: t("questCodeHint"), autocapitalize: "characters", "aria-label": t("questCode") });
  screen.append(
    navBar({ title: t("quest"), back: "/home", action: admin ? h("a", { href: "/quest/admin", "data-link": true, class: "nav-action" }, t("organizer")) : null }),
    head,
    h(
      "div",
      { class: "quest-actions" },
      h("button", { type: "button", class: "btn btn-filled", onclick: () => openScanner(async (c) => (await questCheckin(c)) && draw()) }, icon("qr"), t("scanStation")),
      h("form", { class: "quest-code", onsubmit: async (e) => {
        e.preventDefault();
        const c = stationCodeFrom(codeIn.value);
        if (!c) return;
        if (await questCheckin(c)) codeIn.value = "";
        draw();
      } }, codeIn, h("button", { type: "submit", class: "btn btn-small" }, t("ok")))
    ),
    body
  );
  const ptsEl = h("span", { class: "quest-pts" }, "0");
  const draw = async () => {
    let d;
    try {
      d = await api("GET", "/api/quest");
    } catch (err) {
      body.replaceChildren(h("p", { class: "empty" }, errText(err)));
      return;
    }
    const done = d.stations.filter((s) => s.done).length;
    const ring = h("span", { class: "quest-ring" });
    ring.style.setProperty("--p", String(done / d.stations.length));
    head.replaceChildren(
      ring,
      h("div", { class: "quest-head-text" },
        h("span", { class: "kicker" }, t("questScore")),
        h("span", {}, ptsEl, h("span", { class: "quest-pts-unit" }, " " + t("pts"))),
        h("span", { class: "quest-sub" }, [t("questStations", { n: done, total: d.stations.length }), d.rank ? t("questRank", { n: d.rank }) : null].filter(Boolean).join(" · ")))
    );
    countUp(ptsEl, d.points);
    body.replaceChildren(
      h("h2", { class: "group-header" }, t("questTrail")),
      h("ol", { class: "trail" }, d.stations.map((s, i) =>
        h("li", { class: "trail-stop" + (s.done ? " done" : "") },
          h("span", { class: "trail-dot" }, s.done ? icon("check") : String(i + 1)),
          h("span", { class: "trail-name" }, dataText(s.name)),
          h("span", { class: "trail-pts" }, `+${s.pts}`)))),
      h("h2", { class: "group-header" }, `${t("questRewards")} · ${t("questBalance", { n: d.balance })}`),
      h("div", { class: "group" }, d.rewards.map((r) => {
        const can = !r.claimed && d.balance >= r.cost;
        return h("div", { class: "row reward" },
          h("span", { class: "row-text" }, h("span", { class: "row-value" }, dataText(r.name)), h("span", { class: "row-label" }, `${r.cost} ${t("pts")}`)),
          r.claimed
            ? h("span", { class: "status " + (r.claimed === "given" ? "status-ok" : "status-wait") }, r.claimed === "given" ? t("questGiven") : t("questPending"))
            : h("button", { type: "button", class: "btn btn-small" + (can ? "" : " btn-muted"), disabled: !can, onclick: async () => {
                try {
                  await api("POST", "/api/quest/claim", { rewardId: r.id });
                  celebrate();
                  toast(t("questClaimed"));
                  draw();
                } catch (err) {
                  toast(errText(err));
                }
              } }, t("questClaim")));
      })),
      h("p", { class: "group-footer" }, t("questRewardHint")),
      d.board.length
        ? h("div", {},
            h("h2", { class: "group-header" }, t("questBoard")),
            h("ol", { class: "group board" }, d.board.map((p, i) =>
              h("li", { class: "row" + (p.id === state.user.id ? " me" : "") },
                h("span", { class: "board-rank" }, String(i + 1)),
                avatar(p),
                h("span", { class: "row-text" }, h("span", { class: "row-value" }, p.name), h("span", { class: "row-label" }, p.entity)),
                h("span", { class: "board-pts" }, fmtNum(p.points))))))
        : ""
    );
  };
  draw();
  window.addEventListener("quest-updated", draw);
  return () => window.removeEventListener("quest-updated", draw);
}

// /q/CODE: what the printed QR codes open.
function viewQuestCode(screen, { code }) {
  screen.append(navBar({ title: t("quest"), back: "/home" }), h("div", { class: "loading" }));
  questCheckin(stationCodeFrom(code)).finally(() => go("/quest", { replace: true }));
}

function viewQuestAdmin(screen) {
  const box = h("div", {}, h("div", { class: "loading" }));
  screen.append(navBar({ title: t("questCodes"), back: "/quest", action: h("button", { type: "button", class: "nav-action", onclick: () => print() }, t("print")) }), box);
  (async () => {
    const [{ stations }, { claims }] = await Promise.all([api("GET", "/api/quest"), api("GET", "/api/quest/claims")]);
    await loadScript("/vendor/qr/qrcode.js");
    const qrSvg = (text) => {
      const q = window.qrcode(0, "M");
      q.addData(text);
      q.make();
      const n = q.getModuleCount();
      let d = "";
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 4},${r + 4}h1v1h-1z`;
      return `<svg viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fbfaf4"/><path d="${d}" fill="#0c0c0c"/></svg>`;
    };
    box.replaceChildren(
      h("p", { class: "fineprint" }, t("questCodesHint")),
      h("div", { class: "qr-grid" }, stations.map((s) =>
        h("figure", { class: "qr-card" },
          h("span", { class: "qr-img", html: qrSvg(`${location.origin}/q/${s.code}`) }),
          h("figcaption", {}, h("strong", {}, dataText(s.name)), h("span", {}, `${s.code} · +${s.pts} ${t("pts")}`))))),
      h("h2", { class: "group-header no-print" }, t("questClaims")),
      claims.length
        ? h("div", { class: "group no-print" }, claims.map((c) => {
            const btn = h("button", { type: "button", class: "btn btn-small" + (c.status === "given" ? " btn-muted" : "") }, c.status === "given" ? t("questGiven") : t("questMarkGiven"));
            btn.addEventListener("click", async () => {
              const r = await api("POST", `/api/quest/claims/${c.uid}/${c.rid}`).catch((e) => toast(errText(e)));
              if (!r) return;
              c.status = r.status;
              btn.textContent = r.status === "given" ? t("questGiven") : t("questMarkGiven");
              btn.classList.toggle("btn-muted", r.status === "given");
            });
            return h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-value" }, dataText(c.reward)), h("span", { class: "row-label" }, [c.name, c.entity].filter(Boolean).join(" · "))), btn);
          }))
        : h("p", { class: "empty no-print" }, t("questNoClaims"))
    );
  })().catch((e) => box.replaceChildren(h("p", { class: "empty" }, errText(e))));
}

// ------------------------------------------------------------------ approvals league
// Like AIESEC's "top performing LCs": rank by approvals, realizations or
// completes, per product, with the top three on a podium.
const pct = (a, g) => (g ? Math.round((a / g) * 100) : 0);
const PRODUCTS = ["GV", "GTa", "GTe"];
const METRICS = ["apd", "re", "co"];
const metricVal = (x, m, prod) => (prod === "all" ? PRODUCTS.reduce((a, k) => a + (x.p?.[k]?.[m] || 0), 0) : x.p?.[prod]?.[m] || 0);
const shortLc = (name) => name.replace(/^AIESEC in /i, "");
// The league is served from the CDN for a few seconds. After a save the
// sync event carries the save time, which makes a fresh cache key.
const approvalsUrl = (e) => (e?.detail > 1 ? "/api/approvals?v=" + e.detail : "/api/approvals");
function groupByMc(lcs) {
  const m = new Map();
  for (const x of lcs) {
    const g = m.get(x.mc) || { id: "mc:" + x.mc, name: x.mc, mc: "", approved: 0, goal: 0, week: 0, n: 0, p: Object.fromEntries(PRODUCTS.map((k) => [k, { apd: 0, re: 0, co: 0 }])) };
    g.approved += x.approved;
    g.goal += x.goal;
    g.week += x.week || 0;
    g.n++;
    for (const k of PRODUCTS) for (const mm of METRICS) g.p[k][mm] += x.p?.[k]?.[mm] || 0;
    m.set(x.mc, g);
  }
  return [...m.values()];
}
// Rank with ties sharing a place (1, 2, 2, 4).
function ranked(items, val) {
  const sorted = items.slice().sort((a, b) => val(b) - val(a) || a.name.localeCompare(b.name));
  let place = 0;
  return sorted.map((x, i) => {
    if (i === 0 || val(x) !== val(sorted[i - 1])) place = i + 1;
    return { x, v: val(x), place };
  });
}

function viewApprovals(screen) {
  const admin = state.user.role === "admin";
  const pref = (k, d) => sessionStorage.getItem("appr." + k) || d;
  let mode = pref("mode", "lc"), mc = pref("mc", "all"), metric = pref("metric", "apd"), prod = pref("prod", "all");
  const remember = () => Object.entries({ mode, mc, metric, prod }).forEach(([k, v]) => sessionStorage.setItem("appr." + k, v));
  let data = null;
  const total = h("section", { class: "appr-total" });
  const prodChips = h("div", { class: "chips chips-scroll prod-chips" });
  const mcChips = h("div", { class: "chips chips-scroll" });
  const podium = h("div", { class: "podium-wrap" });
  const list = h("ol", { class: "league" }, h("div", { class: "loading" }));
  screen.append(
    navBar({ title: t("approvals"), back: "/home", action: admin ? h("a", { href: "/approvals/edit", "data-link": true, class: "nav-action" }, t("edit")) : null }),
    total,
    h("div", { class: "pad-x" }, segmented(METRICS.map((m) => [m, t("m_" + m)]), metric, (v) => {
      metric = v;
      draw();
    }, t("approvals"))),
    prodChips,
    h("div", { class: "pad-x appr-tools" },
      segmented([["lc", t("apprLc")], ["mc", t("apprMc")]], mode, (v) => {
        mode = v;
        draw();
      }, t("approvals")),
      h("a", { href: "/approvals/live", "data-link": true, class: "btn btn-small appr-live-btn" }, icon("tv"), t("apprLive"))),
    mcChips,
    podium,
    list
  );
  const totalNum = h("span", { class: "appr-big" }, "0");
  const chipRow = (el, values, cur, label, set) =>
    el.replaceChildren(...values.map((v) => h("button", { type: "button", class: "chip" + (v === cur ? " on" : ""), onclick: () => {
      set(v);
      draw();
    } }, label(v))));
  const draw = () => {
    if (!data) return;
    remember();
    const all = data.lcs;
    const val = (x) => metricVal(x, metric, prod);
    const T = all.reduce((a, x) => a + val(x), 0);
    const G = all.reduce((a, x) => a + x.goal, 0);
    const apdT = all.reduce((a, x) => a + metricVal(x, "apd", prod), 0);
    const showGoal = metric === "apd" && prod === "all";
    const bar = h("span", { class: "appr-bar" }, h("span", {}));
    bar.firstChild.style.setProperty("--w", (showGoal ? Math.min(100, pct(T, G)) : metric === "apd" ? 100 : Math.min(100, pct(T, apdT))) + "%");
    total.replaceChildren(
      h("span", { class: "kicker" }, `${t("apprEurope")} · `, h("span", { lang: "en" }, `${t("m_" + metric)}${prod === "all" ? "" : " · " + prod}`)),
      h("span", { class: "appr-line" }, totalNum, showGoal ? h("span", { class: "appr-goal" }, ` / ${fmtNum(G)}`) : ""),
      bar,
      h("span", { class: "appr-meta" }, [
        showGoal ? t("apprToGoal", { p: pct(T, G) }) : metric !== "apd" ? t("apprConv", { p: pct(T, apdT) }) : null,
        t("apprLcs", { n: all.length }),
        t("apprMcs", { n: new Set(all.map((x) => x.mc)).size }),
      ].filter(Boolean).join(" · ")),
      data.demo ? h("span", { class: "appr-demo" }, t("apprDemo")) : ""
    );
    countUp(totalNum, T);
    chipRow(prodChips, ["all", ...PRODUCTS], prod, (v) => (v === "all" ? t("allProducts") : v), (v) => (prod = v));
    const mcs = [...new Set(all.map((x) => x.mc))].sort((a, b) => mcName(a).localeCompare(mcName(b), locale()));
    mcChips.hidden = mode !== "lc";
    chipRow(mcChips, ["all", ...mcs], mc, (v) => (v === "all" ? t("all") : mcName(v)), (v) => (mc = v));
    const items = mode === "mc" ? groupByMc(all) : all.filter((x) => mc === "all" || x.mc === mc);
    const rows = ranked(items, val);
    const top = Math.max(1, rows[0]?.v || 0);
    const sub = (x) => (mode === "mc" ? t("apprLcs", { n: x.n }) : mcName(x.mc));
    // Podium: 2nd, 1st, 3rd.
    const podiumRows = rows.slice(0, 3);
    podium.replaceChildren(
      ...(podiumRows.length === 3
        ? [h("div", { class: "lbpod" }, [podiumRows[1], podiumRows[0], podiumRows[2]].map((r, i) => {
            const step = h("span", { class: "podium-step" }, h("span", { class: "podium-place" }, String(r.place)));
            return h("div", { class: "podium-col p" + r.place + (i === 1 ? " first" : "") },
              h("span", { class: "podium-name" }, mode === "mc" ? mcName(r.x.name) : shortLc(r.x.name)),
              h("span", { class: "podium-sub" }, sub(r.x)),
              h("span", { class: "podium-val" }, fmtNum(r.v)),
              step);
          }))]
        : [])
    );
    list.replaceChildren(...rows.slice(podiumRows.length === 3 ? 3 : 0).map((r, i) => {
      const x = r.x;
      const p = showGoal ? pct(x.approved, x.goal) : null;
      const fill = h("span", { class: "league-fill" + (p >= 100 ? " done" : "") });
      fill.style.setProperty("--w", (showGoal ? Math.min(100, p) : (r.v / top) * 100) + "%");
      fill.style.setProperty("--d", i * 30 + "ms");
      return h("li", { class: "league-row" },
        h("span", { class: "league-rank" }, String(r.place)),
        h("span", { class: "league-main" },
          h("span", { class: "league-name" }, mode === "mc" ? mcName(x.name) : shortLc(x.name), h("span", { class: "league-mc" }, sub(x))),
          h("span", { class: "league-track" }, fill),
          h("span", { class: "league-nums" },
            showGoal ? `${fmtNum(x.approved)} / ${fmtNum(x.goal)}` : h("strong", { class: "league-val" }, fmtNum(r.v)),
            showGoal ? h("span", { class: "league-pct" }, `${p}%`) : h("span", {}, METRICS.filter((m) => m !== metric).map((m) => `${t("m_" + m + "_s")} ${fmtNum(metricVal(x, m, prod))}`).join(" · ")),
            showGoal && x.week ? h("span", { class: "league-week " + (x.week > 0 ? "up" : "down") }, `${x.week > 0 ? "▲" : "▼"} ${Math.abs(x.week)}`) : null)));
    }));
  };
  const load = (e) => api("GET", approvalsUrl(e)).then((d) => {
    data = d;
    draw();
  }).catch((e) => list.replaceChildren(h("p", { class: "empty" }, errText(e))));
  load();
  window.addEventListener("approvals-updated", load);
  return () => window.removeEventListener("approvals-updated", load);
}

// Full-screen race for the big screen in the plenary. It cycles through
// approvals, realizations and completes on its own.
function viewApprovalsLive(screen) {
  screen.classList.add("live-board");
  const bars = h("div", { class: "race" });
  const big = h("span", { class: "lb-big" }, "0");
  const goal = h("span", { class: "lb-goal" });
  const pctEl = h("span", { class: "lb-pct" });
  const clock = h("span", { class: "lb-clock" });
  const label = h("span", { class: "kicker" });
  const tabs = h("div", { class: "lb-tabs" });
  let mode = "lc";
  let metric = "apd";
  let auto = true;
  let data = null;
  const rows = new Map();
  const autoBtn = h("button", { type: "button", class: "lb-btn on" }, t("apprAuto"));
  autoBtn.addEventListener("click", () => {
    auto = !auto;
    autoBtn.classList.toggle("on", auto);
  });
  screen.append(
    h("header", { class: "lb-head" },
      h("a", { href: "/approvals", "data-link": true, class: "lb-back", "aria-label": t("back") }, icon("back")),
      wordmark(),
      h("span", { class: "lb-title" }, t("apprLiveTitle")),
      clock,
      autoBtn,
      h("button", { type: "button", class: "lb-btn", onclick: () => {
        mode = mode === "lc" ? "mc" : "lc";
        rows.clear();
        bars.replaceChildren();
        draw();
      } }, t("apprSwitch")),
      h("button", { type: "button", class: "lb-btn", onclick: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()) }, t("fullscreen"))),
    h("section", { class: "lb-total" }, label, h("span", { class: "lb-line" }, big, goal), pctEl, tabs),
    bars
  );
  const draw = () => {
    if (!data) return;
    const d = data;
    tabs.replaceChildren(...METRICS.map((m) => h("button", { type: "button", class: "lb-tab" + (m === metric ? " on" : ""), onclick: () => {
      metric = m;
      draw();
    } }, t("m_" + m))));
    const val = (x) => metricVal(x, metric, "all");
    const items = ranked(mode === "mc" ? groupByMc(d.lcs) : d.lcs, val).slice(0, 12);
    const max = Math.max(1, ...items.map((r) => Math.max(r.v, metric === "apd" ? r.x.goal : 0)));
    const T = d.lcs.reduce((a, x) => a + val(x), 0), G = d.lcs.reduce((a, x) => a + x.goal, 0), A = d.lcs.reduce((a, x) => a + x.approved, 0);
    label.replaceChildren(`${t("apprEurope")} · `, h("span", { lang: "en" }, t("m_" + metric)));
    countUp(big, T, 1400);
    goal.textContent = metric === "apd" ? ` / ${fmtNum(G)}` : "";
    pctEl.textContent = metric === "apd" ? t("apprToGoal", { p: pct(T, G) }) : t("apprConv", { p: pct(T, A) });
    // FLIP: remember where rows were, re-order, then animate from there.
    const before = new Map([...rows].map(([id, r]) => [id, r.el.getBoundingClientRect().top]));
    const seen = new Set();
    items.forEach((it, i) => {
      const x = it.x;
      seen.add(x.id);
      let r = rows.get(x.id);
      if (!r) {
        const fill = h("span", { class: "race-fill" });
        const goalMark = h("span", { class: "race-goal" });
        const num = h("span", { class: "race-num" }, "0");
        const el = h("div", { class: "race-row" },
          h("span", { class: "race-rank" }),
          h("span", { class: "race-name" }, mode === "mc" ? mcName(x.name) : shortLc(x.name), h("span", { class: "race-mc" }, mode === "mc" ? "" : mcName(x.mc))),
          h("span", { class: "race-track" }, fill, goalMark),
          num);
        r = { el, fill, goalMark, num };
        rows.set(x.id, r);
      }
      r.el.querySelector(".race-rank").textContent = String(it.place);
      r.el.classList.toggle("lead", it.place === 1);
      r.fill.style.setProperty("--w", (it.v / max) * 100 + "%");
      r.goalMark.hidden = metric !== "apd";
      r.goalMark.style.setProperty("--g", (x.goal / max) * 100 + "%");
      countUp(r.num, it.v, 1200);
      bars.append(r.el);
    });
    for (const [id, r] of rows) if (!seen.has(id)) (r.el.remove(), rows.delete(id));
    if (reduceMotion()) return;
    for (const [id, r] of rows) {
      const old = before.get(id);
      if (old == null) continue;
      const dy = old - r.el.getBoundingClientRect().top;
      if (!dy) continue;
      r.el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 900, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
  };
  const load = (e) => api("GET", approvalsUrl(e)).then((d) => {
    data = d;
    draw();
  }).catch(() => {});
  load();
  const tick = () => (clock.textContent = new Date(nowMs()).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }));
  tick();
  const timers = [
    setInterval(load, 60000),
    setInterval(tick, 10000),
    setInterval(() => {
      if (!auto) return;
      metric = METRICS[(METRICS.indexOf(metric) + 1) % METRICS.length];
      draw();
    }, 15000),
  ];
  window.addEventListener("approvals-updated", load);
  return () => {
    timers.forEach(clearInterval);
    window.removeEventListener("approvals-updated", load);
  };
}

// Organizers: one card per LC with approvals, realizations and completes per
// product, or paste rows straight from a spreadsheet.
function viewApprovalsEdit(screen) {
  const box = h("div", { class: "appr-edit" }, h("div", { class: "loading" }));
  let rows = [];
  const save = h("button", { type: "button", class: "btn btn-filled" }, t("save"));
  const paste = h("textarea", { rows: 5, class: "appr-paste", placeholder: "AIESEC in Istanbul; Türkiye; GV; 40; 25; 10\nAIESEC in Warsaw; Poland; GTa; 12; 8; 3", "aria-label": t("apprPaste") });
  screen.append(
    navBar({ title: t("apprEdit"), back: "/approvals" }),
    h("p", { class: "fineprint" }, t("apprEditHint")),
    h("details", { class: "appr-import" },
      h("summary", {}, t("apprPaste")),
      h("p", { class: "fineprint" }, t("apprPasteHint")),
      paste,
      h("button", { type: "button", class: "btn btn-small", onclick: () => {
        let n = 0;
        for (const line of paste.value.split(/\r?\n/)) {
          const c = line.split(/[;\t,]/).map((s) => s.trim());
          if (c.length < 4 || !c[0]) continue;
          const prodKey = PRODUCTS.find((k) => k.toLowerCase() === c[2].replace(/^[io]/i, "").toLowerCase());
          if (!prodKey) continue;
          let r = rows.find((x) => x.name.toLowerCase() === c[0].toLowerCase());
          if (!r) {
            r = { id: "", name: c[0], mc: c[1], goal: 0, p: Object.fromEntries(PRODUCTS.map((k) => [k, { apd: 0, re: 0, co: 0 }])) };
            rows.push(r);
          }
          if (c[1]) r.mc = c[1];
          r.p[prodKey] = { apd: Number(c[3]) || 0, re: Number(c[4]) || 0, co: Number(c[5]) || 0 };
          n++;
        }
        toast(t("apprPasted", { n }));
        draw();
      } }, t("apprApply"))),
    box,
    h("div", { class: "pad-x appr-edit-actions" },
      h("button", { type: "button", class: "btn", onclick: () => {
        rows.unshift({ id: "", name: "AIESEC in ", mc: "", goal: 0, p: Object.fromEntries(PRODUCTS.map((k) => [k, { apd: 0, re: 0, co: 0 }])) });
        draw();
      } }, t("apprAdd")),
      save,
      h("button", { type: "button", class: "btn", onclick: async () => {
        if (!confirm(t("apprNewWeekQ"))) return;
        await api("POST", "/api/approvals/new-week").then(() => toast(t("saved"))).catch((e) => toast(errText(e)));
      } }, t("apprNewWeek")))
  );
  const numIn = (get, set, label) => {
    const el = h("input", { type: "number", min: 0, inputmode: "numeric", value: get(), "aria-label": label });
    el.addEventListener("input", () => set(Number(el.value) || 0));
    return el;
  };
  const draw = () => {
    box.replaceChildren(...rows.map((r, i) => {
      const txt = (k, cls) => {
        const el = h("input", { type: "text", class: cls, value: r[k], "aria-label": t(k === "name" ? "apprLc" : "apprMc") });
        el.addEventListener("input", () => (r[k] = el.value));
        return el;
      };
      return h("div", { class: "appr-card" },
        h("div", { class: "appr-card-head" }, txt("name", "e-name"), txt("mc", "e-mc"),
          h("button", { type: "button", class: "icon-btn", "aria-label": t("delete"), onclick: () => {
            rows.splice(i, 1);
            draw();
          } }, icon("xmark"))),
        h("div", { class: "appr-grid" },
          h("span", {}), ...METRICS.map((m) => h("span", { class: "appr-grid-h" }, t("m_" + m + "_s"))),
          ...PRODUCTS.flatMap((k) => [h("span", { class: "appr-grid-h" }, k), ...METRICS.map((m) => numIn(() => r.p[k][m], (v) => (r.p[k][m] = v), `${k} ${t("m_" + m)}`))]),
          h("span", { class: "appr-grid-h" }, t("apprGoal")), numIn(() => r.goal, (v) => (r.goal = v), t("apprGoal"))));
    }));
  };
  api("GET", "/api/approvals").then((d) => {
    rows = d.lcs.map((x) => JSON.parse(JSON.stringify(x)));
    draw();
  });
  save.addEventListener("click", async () => {
    save.disabled = true;
    try {
      await api("POST", "/api/approvals", { lcs: rows });
      toast(t("saved"));
      go("/approvals");
    } catch (e) {
      toast(errText(e));
    } finally {
      save.disabled = false;
    }
  });
}

// ------------------------------------------------------------------ conference store
function productArt(p) {
  const art = h("span", { class: "product-art art-" + (p.art || p.id) });
  art.style.setProperty("--c", p.color);
  return art;
}
// Colour dots for products that come in more than one colour (same
// colours as the website's /merch page).
function colorPicker(p, art) {
  if (!p.colors?.length) return { el: null, value: () => "" };
  let cur = p.colors[0].name;
  const dots = p.colors.map((c) => {
    const b = h("button", { type: "button", class: "swatch" + (c.name === cur ? " on" : ""), role: "radio", "aria-checked": String(c.name === cur), "aria-label": c.name, title: c.name, onclick: () => {
      cur = c.name;
      art.style.setProperty("--c", c.hex);
      dots.forEach((d, i) => { const on = p.colors[i].name === cur; d.classList.toggle("on", on); d.setAttribute("aria-checked", String(on)); });
      name.textContent = c.name;
    } });
    b.style.setProperty("--sw", c.hex);
    return b;
  });
  const name = h("span", { class: "swatch-name" }, cur);
  return { el: h("span", { class: "swatches", role: "radiogroup", "aria-label": t("storeColor") }, dots, name), value: () => cur };
}

function viewStore(screen) {
  const admin = state.user.role === "admin";
  const basket = new Map(); // key id|size|color -> {id,size,color,qty,price,name}
  const grid = h("div", { class: "store-grid" }, h("div", { class: "loading" }));
  const mine = h("div", {});
  const bar = h("div", { class: "basket", hidden: true });
  screen.append(
    navBar({ title: t("store"), back: "/home" }),
    h("section", { class: "store-hero" }, h("span", { class: "kicker" }, t("storeKicker")), h("h2", {}, t("storeTitle")), h("p", {}, t("storeSub"))),
    mine,
    grid,
    bar
  );
  const drawBar = () => {
    const items = [...basket.values()];
    bar.hidden = !items.length;
    const n = items.reduce((a, x) => a + x.qty, 0);
    const sum = items.reduce((a, x) => a + x.qty * x.price, 0);
    bar.replaceChildren(
      h("span", { class: "basket-text" }, h("strong", {}, t("storeItems", { n })), ` · €${sum}`),
      h("button", { type: "button", class: "btn btn-small", onclick: async () => {
        try {
          await api("POST", "/api/store/reserve", { items });
          basket.clear();
          celebrate();
          toast(t("storeReserved"));
          load();
        } catch (e) {
          toast(errText(e));
        }
      } }, t("storeReserve"))
    );
  };
  const load = async () => {
    let d;
    try {
      d = await api("GET", "/api/store");
    } catch (e) {
      return grid.replaceChildren(h("p", { class: "empty" }, errText(e)));
    }
    grid.replaceChildren(...d.products.filter((p) => p.on || admin).map((p) => {
      const size = p.sizes.length > 1 ? h("select", { class: "size", "aria-label": t("storeSize") }, p.sizes.map((s) => h("option", { value: s }, s))) : null;
      if (size) size.value = p.sizes.includes("M") ? "M" : p.sizes[0];
      const art = productArt(p);
      const color = colorPicker(p, art);
      const add = h("button", { type: "button", class: "btn btn-small", disabled: !p.on }, t("storeAdd"));
      add.addEventListener("click", () => {
        const sz = size?.value || p.sizes[0] || "";
        const key = p.id + "|" + sz + "|" + color.value();
        const cur = basket.get(key) || { id: p.id, size: sz, color: color.value(), qty: 0, price: p.price, name: p.name };
        cur.qty = Math.min(10, cur.qty + 1);
        basket.set(key, cur);
        try { navigator.vibrate?.(12); } catch {}
        add.classList.remove("pop");
        void add.offsetWidth;
        add.classList.add("pop");
        drawBar();
      });
      const toggle = admin ? h("button", { type: "button", class: "chip" + (p.on ? " on" : ""), onclick: async () => {
        await api("POST", "/api/store/products/" + p.id, { on: !p.on }).catch((e) => toast(errText(e)));
        load();
      } }, p.on ? t("storeOn") : t("storeOff")) : null;
      return h("article", { class: "product" + (p.on ? "" : " off") }, art,
        h("span", { class: "product-cat" }, t("cat_" + p.cat)),
        h("h3", {}, dataText(p.name)),
        color.el,
        h("span", { class: "product-foot" }, h("span", { class: "price" }, `€${p.price}`), size, add),
        toggle);
    }));
    const live = d.reservations.filter((r) => r.status !== "cancelled");
    const n = admin ? live.length : live.reduce((a, r) => a + r.items.reduce((b, i) => b + i.qty, 0), 0);
    mine.replaceChildren(
      h("a", { href: admin ? "/store/admin" : "/store/mine", "data-link": true, class: "store-link" },
        icon(admin ? "list" : "bag"),
        h("span", { class: "row-text" },
          h("span", { class: "row-value" }, admin ? t("storeAllRes") : t("storeMine")),
          h("span", { class: "row-label" }, admin ? t("storeResCount", { n }) : n ? t("storeItems", { n }) : t("storeNone"))),
        icon("chevron"))
    );
  };
  load();
}

const itemText = (i) => `${i.qty}× ${dataText(i.name)}${[i.size, i.color].filter(Boolean).map((x) => " " + x).join(" ·")}`;
const resStatus = (r) => h("span", { class: "status " + (r.status === "collected" ? "status-ok" : r.status === "cancelled" ? "status-off" : "status-wait") }, t("res_" + r.status));
const resDate = (r) => new Date(r.at).toLocaleString(locale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });

const removeBtn = (r, idx, done) => h("button", { type: "button", class: "res-remove", "aria-label": `${t("storeRemove")}: ${r.items[idx].name}`, onclick: async () => {
  await api("POST", "/api/store/reservations/" + r.id, { remove: idx }).then(() => toast(t("storeRemoved"))).catch((e) => toast(errText(e)));
  done();
} }, icon("xmark"));

// A delegate's own reservations: what to collect at the store desk.
function viewStoreMine(screen) {
  const box = h("div", {}, h("div", { class: "loading" }));
  screen.append(navBar({ title: t("storeMine"), back: "/store" }), box);
  const load = () => api("GET", "/api/store").then((d) => {
    const res = d.reservations.filter((r) => r.uid === state.user.id);
    if (!res.length)
      return box.replaceChildren(h("p", { class: "empty" }, t("storeNone")), h("a", { href: "/store", "data-link": true, class: "btn btn-filled store-cta" }, t("storeGo")));
    const open = res.filter((r) => r.status === "reserved");
    const due = open.reduce((a, r) => a + r.total, 0);
    box.replaceChildren(
      open.length ? h("section", { class: "res-sum" }, h("span", { class: "kicker" }, t("storeToCollect")), h("strong", {}, `€${due}`), h("span", {}, t("storePayHint"))) : "",
      ...res.map((r) => h("article", { class: "res-card" + (r.status === "cancelled" ? " off" : "") },
        h("header", { class: "res-head" }, h("span", { class: "res-date" }, resDate(r)), resStatus(r)),
        h("ul", { class: "res-items" }, r.items.map((i, idx) => h("li", {},
          h("span", { class: "res-item" }, itemText(i)),
          h("span", { class: "res-price" }, `€${i.qty * i.price}`),
          r.status === "reserved" ? removeBtn(r, idx, load) : ""))),
        h("footer", { class: "res-foot" },
          h("strong", {}, `€${r.total}`),
          r.status === "reserved"
            ? h("button", { type: "button", class: "btn btn-small btn-muted", onclick: async () => {
                await api("POST", "/api/store/reservations/" + r.id, { status: "cancelled" }).then(() => toast(t("storeCancelled"))).catch((e) => toast(errText(e)));
                load();
              } }, t("storeCancelAll"))
            : "")))
    );
  }).catch((e) => box.replaceChildren(h("p", { class: "empty" }, errText(e))));
  load();
}

// Organizers: every reservation, grouped by person, with totals to prepare.
function viewStoreAdmin(screen) {
  if (state.user.role !== "admin") return go("/store", { replace: true });
  let filter = "reserved", q = "", data = null;
  const totals = h("div", {});
  const list = h("div", {}, h("div", { class: "loading" }));
  const search = h("input", { type: "search", class: "search", placeholder: t("searchPeople"), "aria-label": t("searchPeople"), autocomplete: "off" });
  search.addEventListener("input", () => ((q = search.value.trim().toLowerCase()), draw()));
  const chips = h("div", { class: "chips chips-scroll" });
  const excel = h("a", { href: "/api/store/export", download: "", class: "store-link store-excel" },
    icon("download"),
    h("span", { class: "row-text" }, h("span", { class: "row-value" }, t("storeExcel")), h("span", { class: "row-label" }, t("storeExcelSub"))),
    icon("chevron"));
  screen.append(navBar({ title: t("storeAllRes"), back: "/store" }), excel, totals, h("div", { class: "store-search-wrap" }, search), chips, list);
  const draw = () => {
    if (!data) return;
    const all = data.reservations;
    const count = (st) => all.filter((r) => st === "all" || r.status === st).length;
    chips.replaceChildren(...["reserved", "collected", "cancelled", "all"].map((st) => h("button", { type: "button", class: "chip" + (st === filter ? " on" : ""), onclick: () => ((filter = st), draw()) }, `${st === "all" ? t("all") : t("res_" + st)} · ${count(st)}`)));
    const sum = new Map();
    for (const r of all) if (r.status === "reserved") for (const i of r.items) {
      const v = [i.size, i.color].filter(Boolean).join(" · ");
      const k = dataText(i.name) + (v ? ` (${v})` : "");
      sum.set(k, (sum.get(k) || 0) + i.qty);
    }
    const money = all.filter((r) => r.status === "reserved").reduce((a, r) => a + r.total, 0);
    totals.replaceChildren(
      h("h2", { class: "group-header" }, t("storeTotals")),
      sum.size
        ? h("div", { class: "group" }, [...sum].sort((a, b) => b[1] - a[1]).map(([k, v]) => h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-value" }, k)), h("strong", {}, `× ${v}`))),
            h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-label" }, t("storeToCollect"))), h("strong", {}, `€${money}`)))
        : h("p", { class: "empty" }, t("storeNone"))
    );
    const shown = all.filter((r) => (filter === "all" || r.status === filter) && (!q || `${r.name} ${r.entity} ${r.email || ""} ${r.country || ""} ${r.items.map((i) => i.name).join(" ")}`.toLowerCase().includes(q)));
    const people = new Map();
    for (const r of shown) {
      const p = people.get(r.uid) || { name: r.name, entity: [r.entity, r.country].filter(Boolean).join(" · "), email: r.email || "", web: r.source === "web", res: [] };
      p.res.push(r);
      people.set(r.uid, p);
    }
    list.replaceChildren(
      h("h2", { class: "group-header" }, t("storePeople", { n: people.size })),
      ...(people.size
        ? [...people.values()].sort((a, b) => a.name.localeCompare(b.name)).map((p) => h("article", { class: "res-card" },
            h("header", { class: "res-head" }, h("span", { class: "res-who" }, h("strong", {}, p.name, p.web ? h("span", { class: "res-web" }, t("storeWeb")) : ""), p.entity ? h("span", {}, p.entity) : "", p.email ? h("a", { href: "mailto:" + encodeURIComponent(p.email).replace(/%40/g, "@"), class: "res-mail" }, p.email) : ""), h("strong", {}, `€${p.res.filter((r) => r.status !== "cancelled").reduce((a, r) => a + r.total, 0)}`)),
            ...p.res.map((r) => h("div", { class: "res-line" + (r.status === "cancelled" ? " off" : "") },
              h("span", { class: "row-text" },
                h("ul", { class: "res-items res-items-tight" }, r.items.map((i, idx) => h("li", {}, h("span", { class: "res-item" }, itemText(i)), r.status === "reserved" ? removeBtn(r, idx, load) : ""))),
                h("span", { class: "row-label" }, `${resDate(r)} · €${r.total}`),
                r.note ? h("span", { class: "res-note" }, r.note) : ""),
              resStatus(r),
              r.status === "reserved"
                ? h("button", { type: "button", class: "btn btn-small btn-muted", onclick: async () => {
                    await api("POST", "/api/store/reservations/" + r.id, { status: "cancelled" }).then(() => toast(t("storeCancelled"))).catch((e) => toast(errText(e)));
                    load();
                  } }, t("storeCancelRes"))
                : "",
              r.status !== "cancelled"
                ? h("button", { type: "button", class: "btn btn-small" + (r.status === "collected" ? " btn-muted" : ""), onclick: async () => {
                    await api("POST", "/api/store/reservations/" + r.id, { status: r.status === "collected" ? "reserved" : "collected" }).catch((e) => toast(errText(e)));
                    load();
                  } }, r.status === "collected" ? t("undo") : t("storeCollected"))
                : ""))))
        : [h("p", { class: "empty" }, t("storeNone"))])
    );
  };
  const load = () => api("GET", "/api/store").then((d) => ((data = d), draw())).catch((e) => list.replaceChildren(h("p", { class: "empty" }, errText(e))));
  load();
}

// ------------------------------------------------------------------ global connections map
// The map is our own SVG (public/world-shapes.js, loaded on first visit), so
// there are no tiles, keys or extra libraries. Countries with delegates light
// up; tapping one opens its delegates. Until enough real delegates have
// joined, the page shows clearly labelled sample data so it can be previewed.
const GC_SAMPLE_BELOW = 25; // real delegates with a known country needed to leave preview mode
const ANTALYA = [30.7, 36.9];
// Preview only: delegate counts per country. Not real figures or people.
const GC_SAMPLE = { TR: 64, PL: 38, DE: 31, IT: 29, ES: 26, PT: 18, FR: 17, GR: 16, RO: 15, NL: 14, BE: 12, CZ: 12, HU: 11, AT: 10, GB: 10, UA: 9, BG: 9, SE: 9, DK: 8, FI: 8, HR: 8, RS: 8, NO: 7, CH: 7, SK: 7, LT: 6, SI: 6, GE: 6, EE: 5, LV: 5, IE: 5, AZ: 5, AM: 4, MK: 4, AL: 4, BA: 4, ME: 3, MT: 3, CY: 3, MD: 3, XK: 3, EG: 3, LU: 2, IS: 2, BR: 2, IN: 2, CA: 2 };
const GC_SAMPLE_CONNECTIONS = 1184;

function gcSampleData() {
  const names = regionNames();
  const delegates = [];
  let i = 0;
  for (const [code, n] of Object.entries(GC_SAMPLE))
    for (let k = 0; k < n; k++) delegates.push({ id: `sample-${code}-${k}`, sample: true, name: t("gcSampleName", { n: ++i }), entity: `AIESEC in ${names.of(code)}`, code });
  return { delegates, connections: GC_SAMPLE_CONNECTIONS, sample: true };
}

// Real data once enough delegates have joined, the labelled sample before that.
function gcPick(real, force) {
  const known = (real.delegates || []).filter((d) => countryOf(d.entity)).length;
  if (force === "real") return real;
  return force === "sample" || known < GC_SAMPLE_BELOW ? gcSampleData() : real;
}

// An MC is typed as a country ("Italy", "AIESEC in Türkiye"); show the
// country in the reader's language when we recognise it.
function mcName(mc) {
  const code = countryOf(mc)?.code;
  return code && !/aiesec/i.test(mc) && mc.trim().split(/\s+/).length <= 3 ? regionNames().of(code) || mc : mc;
}

function regionNames() {
  try {
    return new Intl.DisplayNames([locale(), "en"], { type: "region" });
  } catch {
    return { of: (c) => c };
  }
}

const SVGNS = "http://www.w3.org/2000/svg";
function s(tag, attrs = {}) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
  return el;
}

// Group delegates by country, biggest first.
function gcCountries(delegates) {
  const by = new Map();
  for (const d of delegates) {
    const code = d.code || countryOf(d.entity)?.code;
    if (!code) continue;
    if (!by.has(code)) by.set(code, []);
    by.get(code).push(d);
  }
  const names = regionNames();
  return [...by].map(([code, people]) => ({ code, name: names.of(code) || code, people })).sort((a, b) => b.people.length - a.people.length || a.name.localeCompare(b.name, locale()));
}

// A bottom sheet that can scroll; returns its box and a close function.
// locked: no closing by tapping outside or Escape (the sheet closes itself).
function gcSheet(cls = "", { locked = false } = {}) {
  const box = h("div", { class: "sheet " + cls, role: "dialog", "aria-modal": "true" });
  const back = h("div", { class: "sheet-backdrop", onclick: (e) => !locked && e.target === back && close() }, box);
  const onKey = (e) => !locked && e.key === "Escape" && close();
  const close = () => {
    back.classList.remove("show");
    setTimeout(() => back.remove(), 250);
    document.removeEventListener("keydown", onKey);
    box.dispatchEvent(new Event("close"));
  };
  document.addEventListener("keydown", onKey);
  document.body.append(back);
  requestAnimationFrame(() => back.classList.add("show"));
  return { box, close };
}

function gcOpenSample(p) {
  const { box, close } = gcSheet();
  box.append(
    h("div", { class: "sheet-grab", "aria-hidden": "true" }),
    avatar(p, "avatar-xl"),
    h("h2", { class: "sheet-name" }, p.name),
    h("p", { class: "sheet-sub" }, p.entity),
    h("p", { class: "fineprint center" }, t("gcSampleProfile")),
    h("button", { type: "button", class: "btn", onclick: close }, t("close"))
  );
}

function gcOpenCountry(c, onClose) {
  const { box, close } = gcSheet("gc-sheet");
  box.addEventListener("close", () => onClose?.());
  const me = state.user?.id;
  box.append(
    h("div", { class: "sheet-grab", "aria-hidden": "true" }),
    h("div", { class: "gc-sheet-flag", "aria-hidden": "true" }, flag(c.code)),
    h("h2", { class: "sheet-name" }, c.name),
    h("p", { class: "sheet-sub" }, t("gcDelegatesN", { n: c.people.length })),
    h(
      "div",
      { class: "gc-people group" },
      c.people.map((p) =>
        h(
          "button",
          { type: "button", class: "row", onclick: () => {
            close();
            if (p.sample) gcOpenSample(p);
            else if (p.id === me) go("/profile");
            else openPerson(p.id);
          } },
          avatar(p),
          h("span", { class: "row-text" }, h("span", { class: "row-value" }, p.name, p.id === me ? h("span", { class: "gc-you" }, " · " + t("gcYou")) : null), h("span", { class: "row-label" }, [p.position && posLabel(p.position), p.entity].filter(Boolean).join(" · "))),
          icon("chevron", "row-chevron")
        )
      )
    )
  );
}

function viewConnections(screen) {
  screen.classList.add("gc-screen");
  const svg = s("svg", { class: "gc-svg", role: "img", "aria-label": t("gcTitle") });
  const mapBox = h("div", { class: "gc-map" }, svg);
  const statEl = (label) => {
    const n = h("strong", { class: "gc-stat-n" }, "0");
    return { n, el: h("div", { class: "gc-stat" }, n, h("span", { class: "gc-stat-l" }, label)) };
  };
  const sCountries = statEl(t("gcCountries"));
  const sDelegates = statEl(t("gcDelegates"));
  const sLinks = statEl(t("gcConnections"));
  const hint = h("p", { class: "gc-hint" }, icon("hand", "gc-hint-ic"), t("gcTap"));
  const note = h("p", { class: "gc-note", hidden: true }, t("gcSample"));
  const grid = h("div", { class: "gc-grid" }, h("div", { class: "loading" }));
  screen.append(
    navBar({ title: t("gcTitle"), back: "/home" }),
    h("section", { class: "gc-panel" }, mapBox, h("div", { class: "gc-stats" }, sCountries.el, sDelegates.el, sLinks.el)),
    hint,
    h("h2", { class: "gc-h2" }, t("gcByCountry")),
    grid,
    note
  );

  let alive = true;
  let raf = 0;
  let onResize = null;
  const params = new URLSearchParams(location.search);
  const force = params.get("data"); // ?data=sample or ?data=real, for checking both modes

  Promise.all([import("./world-shapes.js"), api("GET", "/api/world").catch(() => ({ delegates: [], connections: 0 }))])
    .then(([geo, real]) => {
      if (!alive) return;
      const data = gcPick(real, force);
      note.hidden = !data.sample;
      const countries = gcCountries(data.delegates || []);
      const total = countries.reduce((n, c) => n + c.people.length, 0);
      countUp(sCountries.n, countries.length, 1100);
      countUp(sDelegates.n, total, 1300);
      countUp(sLinks.n, data.connections || 0, 1500);
      drawMap(geo, countries);
      drawGrid(countries);
    })
    .catch((e) => grid.replaceChildren(h("p", { class: "empty" }, errText(e))));

  let select = () => {};

  function drawGrid(countries) {
    if (!countries.length) return grid.replaceChildren(h("p", { class: "empty" }, t("noPeople")));
    grid.replaceChildren(
      ...countries.map((c, i) => {
        const b = h(
          "button",
          { type: "button", class: "gc-card", onclick: () => select(c.code) },
          h("span", { class: "gc-card-flag", "aria-hidden": "true" }, flag(c.code)),
          h("span", { class: "gc-card-text" }, h("span", { class: "gc-card-name" }, c.name), h("span", { class: "gc-card-n" }, t("gcDelegatesN", { n: c.people.length })))
        );
        b.style.setProperty("--i", Math.min(i, 16));
        return b;
      })
    );
  }

  function drawMap(geo, countries) {
    const byCode = new Map(countries.map((c) => [c.code, c]));
    const max = Math.max(1, ...countries.map((c) => c.people.length));
    const total = countries.reduce((n, c) => n + c.people.length, 0);
    const shapes = new Map(geo.SHAPES.map((r) => [r[0], r]));
    const known = new Map(COUNTRIES.map((c) => [c[0], c]));
    const pointOf = (code) => {
      const k = known.get(code);
      if (k) return geo.project(k[3], k[2]);
      const r = shapes.get(code);
      return r ? [r[2], r[3]] : null;
    };
    const home = geo.project(...ANTALYA);

    // Land: every country, neutral; represented ones get the highlight.
    const land = s("g", { class: "gc-land", transform: "scale(.1)" });
    const paths = new Map();
    let order = 0;
    for (const r of geo.SHAPES) {
      const c = byCode.get(r[0]);
      const p = s("path", { d: r[1], class: c ? "gc-c gc-on" : "gc-c" });
      if (c) {
        p.setAttribute("fill-opacity", (0.5 + 0.5 * Math.sqrt(c.people.length / max)).toFixed(2));
        p.style.setProperty("--d", `${(order++ % 16) * 30 + 100}ms`);
        p.dataset.code = r[0];
        const title = s("title");
        title.textContent = `${c.name}: ${c.people.length}`;
        p.append(title);
        paths.set(r[0], p);
      } else p.dataset.code = r[0];
      land.append(p);
    }

    // Lines from every represented country to Antalya.
    const pts = countries.map((c) => [c, pointOf(c.code)]).filter(([, p]) => p);
    const arcs = s("g", { class: "gc-arcs" });
    pts.forEach(([c, [x, y]], i) => {
      if (c.code === "TR") return;
      const [hx, hy] = home;
      const dx = hx - x, dy = hy - y, len = Math.hypot(dx, dy);
      const bend = Math.min(60, len * 0.22);
      const cx = (x + hx) / 2 + (dy / len) * bend, cy = (y + hy) / 2 - (dx / len) * bend;
      const a = s("path", { d: `M${x.toFixed(1)} ${y.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${hx.toFixed(1)} ${hy.toFixed(1)}`, pathLength: "1", class: "gc-arc" });
      a.style.setProperty("--d", `${400 + (i % 20) * 35}ms`);
      arcs.append(a);
    });

    // Dots for each country, plus a wider invisible tap target for small ones.
    const dots = s("g", { class: "gc-dots" });
    const hits = s("g", { class: "gc-hits" });
    for (const [c, [x, y]] of pts) {
      dots.append(s("circle", { cx: x.toFixed(1), cy: y.toFixed(1), class: "gc-dot" }));
      const hit = s("circle", { cx: x.toFixed(1), cy: y.toFixed(1), class: "gc-hit", "data-code": c.code, "data-area": shapes.get(c.code)?.[4] ?? 0 });
      hits.append(hit);
    }
    const homeG = s("g", { class: "gc-home", transform: `translate(${home[0].toFixed(1)} ${home[1].toFixed(1)})` });
    homeG.append(s("circle", { class: "gc-home-ring", r: 1 }), s("circle", { class: "gc-home-dot", r: 1 }));
    const homeLabel = s("text", { class: "gc-home-label" });
    homeLabel.textContent = t("gcHome");
    homeG.append(homeLabel);

    svg.replaceChildren(land, arcs, dots, homeG, hits);

    // Frame the represented countries (and Antalya), matching the box's shape.
    // Far-off outliers (a few guests from other continents) should not shrink
    // Europe to a dot: frame the nearest countries holding ~92% of delegates.
    const core = [];
    let held = 0;
    for (const item of [...pts].sort((a, b) => Math.hypot(a[1][0] - home[0], a[1][1] - home[1]) - Math.hypot(b[1][0] - home[0], b[1][1] - home[1]))) {
      if (held >= total * 0.92 && core.length >= 3) break;
      core.push(item);
      held += item[0].people.length;
    }
    const xs = [home[0], ...core.map(([, p]) => p[0])], ys = [home[1], ...core.map(([, p]) => p[1])];
    let minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const padX = Math.max(40, (maxX - minX) * 0.12), padY = Math.max(30, (maxY - minY) * 0.14);
    minX -= padX; maxX += padX; minY -= padY; maxY += padY;
    let target;
    const fit = () => {
      const bw = mapBox.clientWidth || 360, bh = mapBox.clientHeight || 360, aspect = bw / bh;
      let w = maxX - minX, hgt = maxY - minY;
      if (w / hgt > aspect) hgt = w / aspect;
      else w = hgt * aspect;
      w = Math.min(w, geo.MAP_W);
      hgt = w / aspect;
      const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
      target = [cx - w / 2, cy - hgt / 2, w, hgt];
      const u = w / bw; // map units per screen pixel
      svg.style.setProperty("--u", u);
      dots.querySelectorAll("circle").forEach((d) => d.setAttribute("r", (2.6 * u).toFixed(2)));
      hits.querySelectorAll("circle").forEach((d) => {
        // Only countries smaller than a fingertip get a round target.
        const small = Number(d.dataset.area) / (u * u) < 900;
        d.setAttribute("r", small ? (16 * u).toFixed(2) : 0);
      });
      homeG.querySelector(".gc-home-dot").setAttribute("r", (4.5 * u).toFixed(2));
      homeG.querySelector(".gc-home-ring").setAttribute("r", (4.5 * u).toFixed(2));
      homeLabel.setAttribute("x", (8 * u).toFixed(2));
      homeLabel.setAttribute("y", (4 * u).toFixed(2));
      homeLabel.setAttribute("font-size", (12 * u).toFixed(2));
      arcs.setAttribute("stroke-width", (1.1 * u).toFixed(2));
    };
    fit();
    const setBox = (b) => svg.setAttribute("viewBox", b.map((v) => v.toFixed(1)).join(" "));
    // Open slightly wider and ease in.
    if (reduceMotion()) setBox(target);
    else {
      const [x0, y0, w0, h0] = target, z = 1.25;
      const from = [x0 - (w0 * (z - 1)) / 2, y0 - (h0 * (z - 1)) / 2, w0 * z, h0 * z];
      const t0 = performance.now(), ms = 1200;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
        setBox(from.map((v, i) => v + (target[i] - v) * e));
        if (k < 1 && alive) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }
    requestAnimationFrame(() => mapBox.classList.add("in"));
    onResize = () => {
      cancelAnimationFrame(raf);
      fit();
      setBox(target);
    };
    window.addEventListener("resize", onResize);

    let selected = null;
    select = (code) => {
      const c = byCode.get(code);
      if (!c) return;
      selected?.classList.remove("gc-sel");
      selected = paths.get(code) || null;
      selected?.classList.add("gc-sel");
      gcOpenCountry(c, () => {
        selected?.classList.remove("gc-sel");
        selected = null;
      });
    };
    svg.addEventListener("click", (e) => {
      const el = e.target.closest("[data-code]");
      if (!el) return;
      const code = el.dataset.code;
      if (byCode.has(code)) select(code);
      else toast(t("gcNone", { c: regionNames().of(code) || code }));
    });
  }

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    if (onResize) window.removeEventListener("resize", onResize);
  };
}

// ------------------------------------------------------------------ congress recap (a story to share)
const CONGRESS_END = Date.parse("2027-04-04T18:00:00+03:00");

function viewRecap(screen) {
  screen.classList.add("recap-screen");
  const deck = h("div", { class: "story" }, h("div", { class: "loading" }));
  const share = h("button", { type: "button", class: "btn btn-filled" }, icon("share"), t("recapShare"));
  screen.append(navBar({ title: t("recapTitle"), back: "/home" }), deck, h("div", { class: "pad-x recap-actions" }, share), h("p", { class: "fineprint center" }, nowMs() < CONGRESS_END ? t("recapSoFar") : t("recapDone")));
  let d = null;
  api("GET", "/api/recap").then((r) => {
    d = r;
    const countries = new Set(r.entities.map((e) => countryOf(e)?.code).filter(Boolean));
    const stat = (n, label, cls = "") => h("div", { class: "story-stat " + cls }, h("span", { class: "story-num", "data-n": "0" }, "0"), h("span", { class: "story-label" }, label));
    const s1 = stat(r.matches, t("recapMet"));
    const s2 = stat(r.messages, t("recapMessages"));
    const s3 = stat(r.points, t("recapPoints"), "accent");
    const s4 = stat(countries.size, t("recapCountries"));
    deck.replaceChildren(
      h("div", { class: "story-card" },
        h("span", { class: "story-sun" }),
        h("div", { class: "story-top" }, wordmark(), h("span", { class: "story-dates" }, "Antalya · 31.03–04.04.2027")),
        h("p", { class: "story-hi" }, t("recapHi", { name: r.name.split(" ")[0] })),
        h("div", { class: "story-grid" }, s1, s2, s3, s4),
        r.topPeer
          ? h("div", { class: "story-peer" }, avatar(r.topPeer, "avatar-lg"), h("span", {}, h("span", { class: "story-label" }, t("recapTop")), h("strong", {}, r.topPeer.name), h("span", { class: "story-small" }, t("recapTopN", { n: r.topPeer.messages }))))
          : null,
        r.rank ? h("p", { class: "story-small" }, t("recapRank", { n: r.rank, total: r.players })) : null,
        h("p", { class: "story-tag" }, "#EUROXPRO27")
      )
    );
    [[s1, r.matches], [s2, r.messages], [s3, r.points], [s4, countries.size]].forEach(([el, n], i) => setTimeout(() => countUp(el.firstChild, n, 1100), 250 + i * 180));
  }).catch((e) => deck.replaceChildren(h("p", { class: "empty" }, errText(e))));

  // 1080×1920 image for Instagram stories, drawn on a canvas.
  share.addEventListener("click", async () => {
    if (!d) return;
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1920;
    const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, 1920);
    g.addColorStop(0, "#0C0C0C");
    g.addColorStop(0.45, "#420000");
    g.addColorStop(0.75, "#720000");
    g.addColorStop(1, "#8E1212");
    x.fillStyle = g;
    x.fillRect(0, 0, 1080, 1920);
    x.fillStyle = "rgba(247,229,208,0.9)";
    x.beginPath();
    x.arc(540, 1560, 230, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = "rgba(12,12,12,0.88)";
    x.fillRect(0, 1600, 1080, 320);
    const font = (w, s) => `${w} ${s}px -apple-system, "SF Pro Display", "Inter", "Segoe UI", sans-serif`;
    x.fillStyle = "#fbfaf4";
    x.font = font(800, 64);
    x.fillText("EUROXPRO'27", 90, 170);
    x.font = font(500, 36);
    x.globalAlpha = 0.8;
    x.fillText("Antalya · 31.03–04.04.2027", 90, 225);
    x.globalAlpha = 1;
    x.font = font(800, 84);
    const hi = t("recapHi", { name: d.name.split(" ")[0] });
    hi.split("\n").forEach((line, i) => x.fillText(line, 90, 400 + i * 96));
    const countries = new Set(d.entities.map((e) => countryOf(e)?.code).filter(Boolean)).size;
    const stats = [[d.matches, t("recapMet")], [d.messages, t("recapMessages")], [d.points, t("recapPoints")], [countries, t("recapCountries")]];
    stats.forEach(([n, label], i) => {
      const cx = 90 + (i % 2) * 470, cy = 640 + Math.floor(i / 2) * 300;
      x.fillStyle = "rgba(251,250,244,0.12)";
      x.beginPath();
      x.roundRect(cx, cy, 430, 260, 36);
      x.fill();
      x.fillStyle = "#fbfaf4";
      x.font = font(800, 120);
      x.fillText(fmtNum(n), cx + 36, cy + 150);
      x.font = font(600, 34);
      x.globalAlpha = 0.85;
      x.fillText(label, cx + 36, cy + 215);
      x.globalAlpha = 1;
    });
    if (d.topPeer) {
      x.font = font(600, 36);
      x.globalAlpha = 0.85;
      x.fillText(t("recapTop"), 90, 1310);
      x.globalAlpha = 1;
      x.font = font(800, 60);
      x.fillText(d.topPeer.name, 90, 1385);
    }
    x.font = font(800, 44);
    x.fillText("#EUROXPRO27", 90, 1820);
    const blob = await new Promise((r) => c.toBlob(r, "image/png"));
    const file = new File([blob], "euroxpro27-recap.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "EUROXPRO'27" });
        return;
      } catch (e) {
        if (e.name === "AbortError") return;
      }
    }
    const a = h("a", { href: URL.createObjectURL(blob), download: "euroxpro27-recap.png" });
    document.body.append(a);
    a.click();
    a.remove();
  });
}

// ------------------------------------------------------------------ push notifications
// Reminders 10 minutes before a session, programme changes, announcements
// and direct messages, even when the app is closed. On iPhone this needs
// iOS 16.4+ and the app added to the Home Screen.
const isIos = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

function b64uBytes(s) {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

// "on" | "off" | "denied" | "ios-install" | "unsupported"
async function pushStatus() {
  if (!pushSupported()) return isIos() && !isStandalone() ? "ios-install" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    return sub && Notification.permission === "granted" ? "on" : "off";
  } catch {
    return "unsupported";
  }
}

async function pushSubscribe() {
  if (!pushSupported()) throw Object.assign(new Error("push_unsupported"), { code: "push_unsupported" });
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw Object.assign(new Error("push_denied"), { code: "push_denied" });
  const reg = await navigator.serviceWorker.ready;
  const { key } = await api("GET", "/api/push");
  const want = b64uBytes(key);
  let sub = await reg.pushManager.getSubscription();
  const have = sub?.options?.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
  if (sub && (!have || have.length !== want.length || have.some((b, i) => b !== want[i]))) {
    await sub.unsubscribe().catch(() => {});
    sub = null;
  }
  sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want });
  await api("POST", "/api/push/subscribe", { subscription: sub.toJSON() });
}

async function pushUnsubscribe() {
  if (!pushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager?.getSubscription();
  if (!sub) return;
  await api("POST", "/api/push/unsubscribe", { endpoint: sub.endpoint }).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}

// After signing in, make sure the server knows this device (it may have been
// subscribed under another account, or the server lost it).
async function pushResync() {
  if ((await pushStatus()) !== "on") return;
  try {
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    await api("POST", "/api/push/subscribe", { subscription: sub.toJSON() });
  } catch {}
}

const pushErrText = (e) => (e.code === "push_denied" ? t("pushDenied") : e.code === "push_unsupported" ? t("pushUnsupported") : errText(e));

function notificationSettings() {
  const wrap = h("div", {});
  const draw = async () => {
    const st = await pushStatus();
    let prefs = null;
    if (st === "on") prefs = (await api("GET", "/api/push").catch(() => ({}))).prefs || null;
    const master = h("input", { type: "checkbox", class: "switch", role: "switch", "aria-label": t("pushTitle") });
    master.checked = st === "on";
    master.disabled = st === "unsupported" || st === "ios-install" || st === "denied";
    master.addEventListener("change", async () => {
      master.disabled = true;
      try {
        if (master.checked) {
          await pushSubscribe();
          toast(t("pushOn"));
        } else await pushUnsubscribe();
      } catch (err) {
        toast(pushErrText(err));
      }
      draw();
    });
    const rows = [h("label", { class: "field switch-row" }, h("span", { class: "field-label" }, icon("bell", "inline-icon"), t("pushTitle")), master)];
    if (st === "on" && prefs) {
      for (const k of ["sessions", "changes", "transfer", "announce", "messages"]) {
        const sw = h("input", { type: "checkbox", class: "switch", role: "switch", "aria-label": t("push_" + k) });
        sw.checked = prefs[k] !== false;
        sw.addEventListener("change", () => api("POST", "/api/push/prefs", { [k]: sw.checked }).catch((err) => toast(errText(err))));
        rows.push(h("label", { class: "field switch-row" }, h("span", { class: "field-label sub" }, t("push_" + k)), sw));
      }
      rows.push(
        h("button", { type: "button", class: "row row-action", onclick: async () => {
          try {
            const { sent } = await api("POST", "/api/push/test");
            toast(sent ? t("pushTestSent") : t("pushTestNone"));
          } catch (err) {
            toast(errText(err));
          }
        } }, h("span", { class: "row-text" }, h("span", { class: "row-value tint" }, t("pushTest"))))
      );
    }
    const hint = { "ios-install": t("pushIosHint"), unsupported: t("pushUnsupported"), denied: t("pushDenied"), off: t("pushHint"), on: t("pushHint") }[st];
    wrap.replaceChildren(h("h2", { class: "group-header" }, t("notifications")), h("div", { class: "group" }, rows), h("p", { class: "group-footer" }, hint));
  };
  draw();
  return wrap;
}

if ("serviceWorker" in navigator) {
  // A tapped notification while the app is open: go to its page.
  navigator.serviceWorker.addEventListener("message", (e) => {
    if (e.data?.type === "open" && e.data.url) {
      const u = new URL(e.data.url, location.origin);
      if (u.origin === location.origin) go(u.pathname + u.search);
    }
  });
}

// ------------------------------------------------------------------ home
// Like the 2024 app's main page: one big button per area of the congress.
// İznik tile medallion, the same art the website's home opens with:
// a Seljuk star lattice behind, an eight-point star that draws itself
// in, eight tulips and eight buds that open, rings that turn slowly in
// opposite directions and the tulip X standing still in the middle.
// The markup is a static string (no user data). No style attributes,
// so the strict CSP is happy; delays come from :nth-child in app.css.
const TILE_SVG = (() => {
  const C = "#F7E5D0", R = "#B01C1C", D = "#720000";
  const r2 = (n) => Math.round(n * 100) / 100;
  const polar = (r, deg) => { const a = ((deg - 90) * Math.PI) / 180; return [r2(r * Math.cos(a)), r2(r * Math.sin(a))]; };
  const star = (Rr) => Array.from({ length: 16 }, (_, k) => polar(k % 2 ? Rr * 0.765 : Rr, k * 22.5).join(",")).join(" ");
  const tulip =
    `<path d="M0 30C-10 22-30 14-40 -6C-26 0-12 8 0 20Z" fill="${C}"/><path d="M0 30C10 22 30 14 40 -6C26 0 12 8 0 20Z" fill="${C}"/>` +
    `<path d="M0 34V-2" stroke="${C}" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M0 0C-17-4-22-24-17-58C-11-40-5-30 0-24Z" fill="${R}" stroke="${C}" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M0 0C17-4 22-24 17-58C11-40 5-30 0-24Z" fill="${R}" stroke="${C}" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M0 2C-9 0-11-22 0-66C11-22 9 0 0 2Z" fill="${D}" stroke="${C}" stroke-width="2" stroke-linejoin="round"/><circle cy="-14" r="2.4" fill="${C}"/>`;
  const bud = `<path d="M0 8C-8 4-9-10 0-24C9-10 8 4 0 8Z" fill="${R}" stroke="${C}" stroke-width="1.8"/><circle cy="-34" r="3.2" fill="${C}"/>`;
  let outer = `<circle r="296" fill="none" stroke="${C}" stroke-width="2"/><circle r="276" fill="none" stroke="${C}" opacity=".6"/>`;
  for (let k = 0; k < 72; k++) { const [x, y] = polar(286, k * 5); outer += `<circle cx="${x}" cy="${y}" r="${k % 3 ? 1.8 : 3.4}" fill="${k % 3 ? C : R}"/>`; }
  outer += `<circle r="232" fill="none" stroke="${C}" stroke-width="1.5"/>`;
  for (let k = 0; k < 24; k++) { const [a, b] = polar(232, k * 15), [c, d] = polar(232, (k + 1) * 15); outer += `<path d="M${a} ${b}A30 30 0 0 1 ${c} ${d}" fill="none" stroke="${C}" stroke-width="1.5"/>`; }
  let inner = `<circle r="216" fill="${D}" opacity=".35"/>` +
    `<polygon class="th-draw" pathLength="1" points="${star(150)}" fill="#0C0C0C" stroke="${C}" stroke-width="2.5" stroke-linejoin="round"/>` +
    `<polygon class="th-draw th-draw-2" pathLength="1" points="${star(132)}" fill="none" stroke="${R}" stroke-width="1.5" stroke-linejoin="round"/>`;
  for (let k = 0; k < 8; k++) { const a = k * 45 + 22.5, [x, y] = polar(146, a); inner += `<g transform="translate(${x} ${y}) rotate(${a}) scale(.95)"><g class="th-bloom">${tulip}</g></g>`; }
  for (let k = 0; k < 8; k++) { const a = k * 45, [x, y] = polar(178, a); inner += `<g transform="translate(${x} ${y}) rotate(${a})"><g class="th-bloom th-bud">${bud}</g></g>`; }
  const svg = (cls, body) => `<svg class="th-ring ${cls}" viewBox="-300 -300 600 600" aria-hidden="true">${body}</svg>`;
  return `<div class="th-lattice"></div><div class="th-medallion"><div class="th-spin">${svg("th-ring-out", outer)}${svg("th-ring-in", inner)}</div>` +
    `<div class="th-core"><img src="/brand/mark-x.webp" alt="" width="120" height="107" decoding="async"></div></div>`;
})();
const tileArt = (cls) => h("div", { class: "th " + cls, "aria-hidden": "true", html: TILE_SVG });
const CONGRESS_START = Date.parse("2027-03-31T10:00:00+03:00");

function countdownParts(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 86400), Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60];
}

let homeSeen = false; // tiles fly in on the first visit only
function viewHome(screen) {
  const u = state.user;
  screen.classList.add("home");
  const cleanups = [];

  // Hero: the İznik tile medallion with a live countdown, or what's on during the congress.
  const heroBody = h("div", { class: "hero-body" });
  const hero = h(
    "section",
    { class: "hero" },
    tileArt("hero-art"),
    h("div", { class: "hero-shade" }),
    h("div", { class: "hero-top" }, wordmark(), h("div", { class: "hero-actions" },
      u.role === "admin" ? h("a", { href: "/admin", "data-link": true, class: "home-admin", "aria-label": adminText("adminTitle") }, icon("shield"), h("span", {}, adminText("adminShort"))) : null,
      h("a", { href: "/profile", "data-link": true, class: "home-me", "aria-label": t("tabProfile") }, avatar(u)))),
    heroBody
  );
  const units = ["cdDays", "cdHours", "cdMin", "cdSec"];
  const cells = units.map(() => h("span", { class: "cd-num" }, "0"));
  const drawHero = () => {
    const now = nowMs();
    if (now < CONGRESS_START) {
      if (!heroBody.querySelector(".cd")) {
        heroBody.replaceChildren(
          h("p", { class: "hero-hello" }, t("hello", { name: u.name.split(" ")[0] })),
          // A delegate pass: where you are going, when, and how long is left.
          h("div", { class: "hero-pass" },
            h("div", { class: "hp-top" },
              h("span", { class: "hp-to" }, "AYT"),
              h("img", { class: "hp-mark", src: "/brand/mark-x.webp", alt: "", width: 40, height: 36 })),
            h("p", { class: "hp-dates" }, t("dates")),
            h("div", { class: "hp-perf", "aria-hidden": "true" }),
            h("p", { class: "hero-kicker" }, t("untilCongress")),
            h("div", { class: "cd" }, units.map((k, i) => h("span", { class: "cd-cell" }, cells[i], h("span", { class: "cd-unit" }, t(k))))))
        );
      }
      // Digits that change roll up into place (they are already in place if the animation never runs).
      countdownParts(CONGRESS_START - now).forEach((v, i) => {
        const txt = String(i ? String(v).padStart(2, "0") : v);
        if (cells[i].textContent === txt) return;
        const first = cells[i].textContent === "0" && !cells[i].dataset.on;
        cells[i].dataset.on = "1";
        cells[i].textContent = txt;
        if (first) return;
        cells[i].classList.remove("tick");
        void cells[i].offsetWidth;
        cells[i].classList.add("tick");
      });
    } else {
      const agenda = state.agenda || cachedAgenda();
      heroBody.replaceChildren(h("p", { class: "hero-hello" }, t("hello", { name: u.name.split(" ")[0] })), agenda ? liveCard(agenda) : h("p", { class: "hero-sub" }, t("dates")));
    }
  };
  drawHero();
  cleanups.push(ambientLight(hero));
  const tick = setInterval(drawHero, 1000);
  cleanups.push(() => clearInterval(tick));

  // Depth on scroll: the tile art drifts slower than the page and the greeting fades a little.
  if (!reduceMotion()) {
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = Math.min(Math.max(window.scrollY, 0), 400);
        hero.style.setProperty("--py", (y * 0.35).toFixed(1) + "px");
        hero.style.setProperty("--fade", (1 - y / 520).toFixed(3));
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    cleanups.push(() => window.removeEventListener("scroll", onScroll));
  }

  // Tiles fill in with live numbers as they arrive.
  const tile = (href, ic, label, cls = "") => {
    const sub = h("span", { class: "tile-sub" });
    const extra = h("span", { class: "tile-extra" });
    const el = h("a", { href, "data-link": true, class: "tile " + cls }, h("span", { class: "tile-head" }, icon(ic, "tile-ic"), icon("chevron", "tile-go")), extra, h("span", { class: "tile-label" }, label), sub);
    return { el, sub, extra };
  };
  const agendaT = tile("/agenda", "agenda", t("tabAgenda"), "wide accent");
  const peopleT = tile("/people", "people", t("directory"));
  const hallT = tile("/plenary", "plenary", t("tabPlenary"), "dark");
  const meetT = tile("/meet", "meet", t("tabMeet"), "accent-soft");
  const annT = tile("/info", "megaphone", t("announcements"), "wide");
  const teamT = tile("/team", "team", t("team"));
  const reqT = tile("/requests", "inbox", t("requests"));
  const mapT = tile("/map", "map", t("tabMap"));
  const questT = tile("/quest", "compass", t("quest"), "sunset-tile");
  const apprT = tile("/approvals", "trophy", t("approvals"), "wide dark");
  const storeT = tile("/store", "bag", t("store"));
  const recapT = tile("/recap", "sparkle", t("recapTitle"), "wide recap-tile");
  const gcT = tile("/connections", "globe", t("gcTitle"), "wide gc-tile");
  const cardT = tile("/contacts", "card", ct("myCard"), "wide card-tile");
  const busT = tile("/transfer", "bus", tt("title"), "wide bus-tile");
  const adminT = u.role === "admin" ? tile("/admin", "shield", adminText("adminTitle"), "wide dark admin-tile") : null;
  if (adminT) {
    adminT.sub.textContent = adminText("adminTile");
    const drawPending = (n) => adminT.extra.replaceChildren(n ? h("span", { class: "admin-pending-pill" }, `${n} · ${adminText("cPending")}`) : "");
    const loadPending = () => api("GET", "/api/admin/overview").then((d) => drawPending(d.counts.pending)).catch(() => {});
    loadPending();
    window.addEventListener("admin-updated", loadPending);
    cleanups.push(() => window.removeEventListener("admin-updated", loadPending));
  }
  gcT.sub.textContent = t("gcTile");
  questT.sub.textContent = t("questTile");
  storeT.sub.textContent = t("storeTile");
  recapT.sub.textContent = t("recapTile");
  apprT.sub.textContent = t("apprTile");
  agendaT.sub.textContent = t("homeAgendaSub");
  peopleT.sub.textContent = t("directoryHint");
  hallT.sub.textContent = t("plenaryTile");
  meetT.sub.textContent = t("meetTile");
  annT.sub.textContent = t("announcementsHint");
  teamT.sub.textContent = t("teamHint");
  reqT.sub.textContent = t("requestsHint");
  mapT.sub.textContent = t("mapTile");
  cardT.sub.textContent = ct("cardTile");
  busT.sub.textContent = tt("tile");

  const nudge = h("div", { class: "push-nudge-slot" });
  pushStatus().then((st) => {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem("pushNudge") === "off";
    } catch {}
    if (dismissed || !["off", "ios-install"].includes(st)) return;
    const close = () => {
      try {
        localStorage.setItem("pushNudge", "off");
      } catch {}
      nudge.replaceChildren();
    };
    const card = h(
      "div",
      { class: "push-nudge" },
      icon("bell", "push-nudge-icon"),
      h("div", { class: "push-nudge-text" }, h("strong", {}, t("pushNudgeTitle")), h("span", {}, st === "ios-install" ? t("pushIosHint") : t("pushNudgeBody"))),
      st === "off"
        ? h("button", { type: "button", class: "btn btn-small", onclick: async () => {
            try {
              await pushSubscribe();
              toast(t("pushOn"));
              close();
            } catch (err) {
              toast(pushErrText(err));
            }
          } }, t("pushTurnOn"))
        : null,
      h("button", { type: "button", class: "icon-btn push-nudge-x", "aria-label": t("close"), onclick: close }, icon("xmark"))
    );
    nudge.replaceChildren(card);
  });

  // Light follows the finger (or cursor) across a tile; a small tilt on desktop hover.
  const spot = (e) => {
    const el = e.target.closest?.(".tile");
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
    el.style.setProperty("--my", (y * 100).toFixed(1) + "%");
    if (e.pointerType === "mouse" && !reduceMotion()) {
      el.style.setProperty("--rx", ((0.5 - y) * 5).toFixed(2) + "deg");
      el.style.setProperty("--ry", ((x - 0.5) * 6).toFixed(2) + "deg");
    }
  };
  const unspot = (e) => {
    const el = e.target.closest?.(".tile");
    if (el && !el.contains(e.relatedTarget)) ["--rx", "--ry"].forEach((k) => el.style.removeProperty(k));
  };

  screen.append(
    hero,
    nudge,
    h("div", { class: "bento" + (homeSeen ? " seen" : ""), onpointermove: spot, onpointerdown: spot, onpointerout: unspot }, [...(adminT ? [adminT] : []), ...(nowMs() > CONGRESS_END - 864e5 ? [recapT] : []), agendaT, busT, peopleT, hallT, cardT, gcT, meetT, questT, apprT, storeT, teamT, annT, reqT, mapT].map((x, i) => {
      x.el.style.setProperty("--i", i);
      return x.el;
    })),
    // Signed off like the website's footer.
    h("footer", { class: "home-signoff" }, h("p", { class: "so-title" }, t("signoff")), h("p", { class: "so-credit" }, "by CCVP IT Elif Kurnaz"))
  );

  homeSeen = true;

  // Next session for the agenda tile.
  const nextSession = (agenda) => {
    const now = nowMs();
    const open = allSessions(agenda).filter((x) => x.s.status !== "cancelled" && x.end > now).sort((a, b) => a.start - b.start);
    const plan = getPlan();
    const mine = open.find((x) => plan.has(x.s.id));
    const up = mine || open[0];
    if (!up) return;
    agendaT.extra.replaceChildren(mine ? h("span", { class: "tile-pill" }, icon("starFill"), t("planNext")) : "", h("span", { class: "tile-big" }, up.s.title), h("span", { class: "tile-meta" }, `${fmtDay(up.day.date, { weekday: "short", day: "numeric", month: "short" })} · ${up.s.start} · ${up.s.location}`));
    agendaT.sub.textContent = "";
  };
  const cachedA = state.agenda || cachedAgenda();
  if (cachedA) nextSession(cachedA);
  loadAgenda(!!cachedA).then(nextSession).catch(() => {});
  // Translations of the agenda arrive a moment after the first load (and
  // organizers edit it live): redraw the tile, the hero card follows each second.
  const onAgenda = () => state.agenda && nextSession(state.agenda);
  window.addEventListener("agenda-updated", onAgenda);
  cleanups.push(() => window.removeEventListener("agenda-updated", onAgenda));

  // Faces of a few delegates and how many there are.
  api("GET", "/api/people").then(({ people }) => {
    const faces = people.slice(0, 4).map((p) => avatar(p, "face"));
    peopleT.extra.replaceChildren(h("span", { class: "faces" }, faces), numSpan("tile-num", people.length + 1));
    const cs = gcCountries(gcPick({ delegates: [...people, state.user] }).delegates);
    gcT.extra.replaceChildren(h("span", { class: "gc-flags", "aria-hidden": "true" }, cs.slice(0, 9).map((c) => h("span", {}, flag(c.code)))), h("span", { class: "tile-num" }, t("gcCountriesN", { n: cs.length })));
  }).catch(() => {});

  // Saved contacts for the card tile.
  api("GET", "/api/contacts").then(({ contacts }) => {
    state.contacts = contacts;
    if (!contacts.length) return;
    cardT.extra.replaceChildren(h("span", { class: "faces" }, contacts.slice(0, 4).map((p) => avatar(p, "face"))), numSpan("tile-num", contacts.length));
  }).catch(() => {});

  // Matches so far for the Meet tile.
  api("GET", "/api/meet/matches").then(({ matches }) => {
    if (!matches.length) return;
    meetT.extra.replaceChildren(h("span", { class: "faces" }, matches.slice(0, 4).map((p) => avatar(p, "face"))), numSpan("tile-num", matches.length));
    meetT.sub.textContent = t("matchesCount", { n: matches.length });
  }).catch(() => {});

  // How many people are in the hall right now, with tiny figures.
  const hallCount = () =>
    api("GET", "/api/plenary?n=6").then(({ people, count }) => {
      const n = count ?? people.length;
      hallT.extra.replaceChildren(h("span", { class: "mini-hall" }, people.slice(0, 6).map((p) => figure(p))), h("span", { class: "tile-num" }, String(n)));
      hallT.sub.textContent = t("inHall", { n });
    }).catch(() => {});
  hallCount();
  let hallTicks = 0;
  const hallTimer = setInterval(() => document.visibilityState === "visible" && (!state.lite || ++hallTicks % 4 === 0) && hallCount(), 15000);
  cleanups.push(() => clearInterval(hallTimer));

  const drawAnn = () =>
    latestAnnouncement().then((a) => {
      if (!a) return;
      annT.extra.replaceChildren(h("span", { class: "tile-big" }, a.title), a.deadline ? h("span", { class: "tile-meta strong" }, deadlineText(a)) : null);
      annT.sub.textContent = "";
    }).catch(() => {});
  drawAnn();
  window.addEventListener("announcements-updated", drawAnn);
  cleanups.push(() => window.removeEventListener("announcements-updated", drawAnn));

  // Quest points and the approvals race, live.
  api("GET", "/api/quest").then((d) => {
    const done = d.stations.filter((s) => s.done).length;
    questT.extra.replaceChildren(numSpan("tile-num", d.points, " " + t("pts")));
    questT.sub.textContent = t("questStations", { n: done, total: d.stations.length });
  }).catch(() => {});
  api("GET", "/api/approvals").then((d) => {
    const top = d.lcs.slice().sort((a, b) => b.approved / (b.goal || 1) - a.approved / (a.goal || 1)).slice(0, 4);
    apprT.extra.replaceChildren(
      h("span", { class: "mini-race" }, top.map((x) => {
        const b = h("span", { class: "mini-bar" }, h("span", {}), h("em", {}, x.name.replace(/^AIESEC in /, "")));
        b.firstChild.style.setProperty("--w", Math.min(100, pct(x.approved, x.goal)) + "%");
        return b;
      }))
    );
  }).catch(() => {});

  // Opened someone's card QR before signing in: save them now.
  const pendingCard = sessionStorage.getItem("cardToken");
  if (pendingCard) {
    sessionStorage.removeItem("cardToken");
    setTimeout(() => go("/c/" + pendingCard), 0);
  }
  // Opened a station QR before signing in: check in now.
  const pendingCode = sessionStorage.getItem("questCode");
  if (pendingCode) {
    sessionStorage.removeItem("questCode");
    setTimeout(() => go("/q/" + pendingCode), 0);
  }

  return () => cleanups.forEach((f) => f());
}

// ------------------------------------------------------------------ congress modules
// Modelled on the 2024 delegate app: delegates by position, the CC team,
// announcements with deadlines, and requests/complaints to the organizers.

const POSITIONS = ["MCPc", "MCPe", "MCVP", "LCP", "LCVP", "Other"];
const posLabel = (p) => (p === "Other" ? t("pos_Other") : p);
const forPosition = (s, pos) => !s.audience?.length || s.audience.includes(pos);

function positionSelect(value, name) {
  const sel = h("select", { name, "aria-label": t("position") }, h("option", { value: "" }, t("positionNone")), POSITIONS.map((p) => h("option", { value: p }, posLabel(p))));
  sel.value = value;
  return sel;
}

// LC and (when they chose to share it) phone, with call / WhatsApp buttons.
function personFacts(p) {
  const rows = [];
  if (p.entity) rows.push(h("div", { class: "row" }, icon("globe", "row-icon"), h("span", { class: "row-text" }, h("span", { class: "row-label" }, t("lc")), h("span", { class: "row-value" }, p.entity))));
  if (p.phone) {
    const digits = p.phone.replace(/[^+0-9]/g, "");
    rows.push(h("div", { class: "row person-phone" }, icon("phone", "row-icon"),
      h("span", { class: "row-text" }, h("span", { class: "row-label" }, t("phone")), h("a", { class: "row-value", href: "tel:" + digits, dir: "ltr" }, p.phone)),
      h("span", { class: "person-phone-acts" },
        h("a", { class: "btn btn-tinted btn-small", href: "tel:" + digits }, t("callPhone")),
        h("a", { class: "btn btn-tinted btn-small", href: "https://wa.me/" + digits.replace(/^\+/, ""), target: "_blank", rel: "noopener noreferrer" }, t("whatsapp")))));
  } else if (p.phoneLimited) rows.push(h("p", { class: "fineprint center" }, t("phoneLimited")));
  return rows.length ? h("div", { class: "group person-facts" }, rows) : "";
}

// Bottom sheet with someone's card and a message button.
async function openPerson(id) {
  if (id === state.user.id) return;
  const box = h("div", { class: "sheet", role: "dialog", "aria-modal": "true" }, h("div", { class: "loading" }));
  const back = h("div", { class: "sheet-backdrop", onclick: (e) => e.target === back && close() }, box);
  const close = () => {
    back.classList.remove("show");
    setTimeout(() => back.remove(), 250);
    document.removeEventListener("keydown", onKey);
  };
  const onKey = (e) => e.key === "Escape" && close();
  document.addEventListener("keydown", onKey);
  document.body.append(back);
  requestAnimationFrame(() => back.classList.add("show"));
  try {
    const { person: p } = await api("GET", "/api/people/" + encodeURIComponent(id));
    box.replaceChildren(
      h("div", { class: "sheet-grab", "aria-hidden": "true" }),
      avatar(p, "avatar-xl"),
      h("h2", { class: "sheet-name" }, p.name),
      p.title || p.position ? h("p", { class: "sheet-sub" }, [p.title, p.position && posLabel(p.position)].filter(Boolean).join(" · ")) : "",
      personFacts(p),
      // replaceChildren() prints null as text, so empty strings here.
      p.bio ? h("p", { class: "sheet-bio" }, p.bio) : "",
      p.bioTranslated ? h("p", { class: "fineprint center" }, t("translatedFrom")) : "",
      p.blocked
        ? h("p", { class: "fineprint center" }, st("blockedNote"))
        : h("button", { type: "button", class: "btn btn-filled", onclick: async () => {
            try {
              const { id: conv } = await api("POST", "/api/conversations/dm", { userId: p.id });
              close();
              go("/messages/" + encodeURIComponent(conv));
            } catch (err) {
              toast(errText(err));
            }
          } }, icon("messages"), t("sendMessage")),
      SECURITY.personActions(p, () => {
        close();
        openPerson(p.id);
      })
    );
  } catch (e) {
    toast(errText(e));
    close();
  }
}

function viewDirectory(screen) {
  const search = h("input", { type: "search", class: "search", placeholder: t("searchPeople"), "aria-label": t("searchPeople"), autocomplete: "off" });
  let filter = sessionStorage.getItem("dirPos") || "";
  const chips = h("div", { class: "chips chips-scroll", role: "radiogroup", "aria-label": t("position") });
  const list = h("div", { class: "group" }, h("div", { class: "loading" }));
  screen.append(navBar({ title: t("directory"), back: "/home", action: h("a", { href: "/connections", "data-link": true, class: "nav-action" }, icon("globe"), t("worldShort")) }), h("div", { class: "pad" }, search), chips, list);
  let people = [];
  const drawChips = () =>
    chips.replaceChildren(
      ...[["", t("all")], ...POSITIONS.map((p) => [p, posLabel(p)])].map(([v, label]) => {
        const n = v ? people.filter((p) => p.position === v).length : people.length;
        return h("button", { type: "button", role: "radio", "aria-checked": String(filter === v), class: "chip" + (filter === v ? " on" : ""), onclick: () => {
          filter = v;
          sessionStorage.setItem("dirPos", v);
          drawChips();
          draw();
        } }, label, h("span", { class: "chip-n" }, n));
      })
    );
  const draw = () => {
    const q = search.value.trim().toLocaleLowerCase(locale());
    const items = people.filter((p) => (!filter || p.position === filter) && (!q || `${p.name} ${p.entity}`.toLocaleLowerCase(locale()).includes(q)));
    if (!items.length) return list.replaceChildren(h("p", { class: "empty" }, t("noPeople")));
    list.replaceChildren(
      ...items.map((p) =>
        h("button", { type: "button", class: "row", onclick: () => openPerson(p.id) },
          avatar(p),
          h("span", { class: "row-text" }, h("span", { class: "row-value" }, p.name), h("span", { class: "row-label" }, [p.position && posLabel(p.position), p.entity].filter(Boolean).join(" · "))),
          icon("chevron", "row-chevron"))
      )
    );
  };
  search.addEventListener("input", draw);
  api("GET", "/api/people").then((d) => {
    people = d.people;
    drawChips();
    draw();
  }).catch((e) => list.replaceChildren(h("p", { class: "empty" }, errText(e))));
}

// First and last name, so "Berfin Türkü Dağlı" becomes "BD" (as on the website).
function teamInitials(name) {
  const parts = String(name || "").split(/\s+/).filter(Boolean);
  const picked = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts;
  return picked.map((x) => x[0].toLocaleUpperCase("tr")).join("");
}
function teamAvatar(m, cls) {
  return m.photo ? avatar(m, cls) : h("span", { class: `avatar team-initials ${cls}`, "aria-hidden": "true" }, teamInitials(m.name));
}
const instaUrl = (v) => "https://instagram.com/" + String(v).replace(/^@/, "");
const telegramUrl = (v) => "https://t.me/" + String(v).replace(/^@/, "");

function teamSheet(m) {
  const { box, close } = gcSheet("team-sheet");
  box.setAttribute("aria-label", m.name);
  const links = [
    m.email ? h("a", { class: "row row-action", href: "mailto:" + m.email }, icon("messages", "row-icon"), h("span", { class: "row-text" }, h("span", { class: "row-value" }, t("email")), h("span", { class: "row-label" }, m.email))) : null,
    m.telegram ? h("a", { class: "row row-action", href: telegramUrl(m.telegram), target: "_blank", rel: "noopener noreferrer" }, icon("telegram", "row-icon"), h("span", { class: "row-text" }, h("span", { class: "row-value" }, "Telegram"), h("span", { class: "row-label" }, m.telegram))) : null,
    m.linkedin ? h("a", { class: "row row-action", href: m.linkedin, target: "_blank", rel: "noopener noreferrer" }, icon("people", "row-icon"), h("span", { class: "row-text" }, h("span", { class: "row-value" }, "LinkedIn"), h("span", { class: "row-label" }, m.linkedin.replace(/^https:\/\/(www\.)?/, "")))) : null,
    m.instagram ? h("a", { class: "row row-action", href: instaUrl(m.instagram), target: "_blank", rel: "noopener noreferrer" }, icon("profile", "row-icon"), h("span", { class: "row-text" }, h("span", { class: "row-value" }, "Instagram"), h("span", { class: "row-label" }, m.instagram))) : null,
  ].filter(Boolean);
  const msg = m.uid && m.uid !== state.user.id
    ? h("button", { type: "button", class: "btn btn-filled", onclick: async () => {
        try {
          const { id: conv } = await api("POST", "/api/conversations/dm", { userId: m.uid });
          close();
          go("/messages/" + encodeURIComponent(conv));
        } catch (err) {
          toast(errText(err));
        }
      } }, t("teamMessage"))
    : !m.uid ? h("p", { class: "fineprint center" }, t("teamNoAccount")) : "";
  box.append(
    h("div", { class: "sheet-grab", "aria-hidden": "true" }),
    teamAvatar(m, "avatar-xl"),
    h("h2", { class: "sheet-name" }, m.name),
    h("p", { class: "sheet-sub" }, [m.role, m.dept && !String(m.role).toLowerCase().includes(m.dept.toLowerCase()) ? m.dept : ""].filter(Boolean).join(" · ")),
    links.length ? h("div", { class: "group team-links" }, links) : "",
    msg,
    h("button", { type: "button", class: "btn btn-plain", onclick: close }, t("close"))
  );
}

// CC Delight masthead: bordeaux halftone band with the team's own logo
// (lokum on an İznik plate, from the CC's Canva file) and the tagline.
function teamMasthead() {
  return h("section", { class: "cc-masthead" },
    h("h2", { class: "cc-name" },
      h("img", { class: "cc-logo", src: "/brand/cc-delight-on-dark.webp", alt: "CC Delight", width: 706, height: 399, decoding: "async" })),
    h("p", { class: "cc-tag" }, t("teamTagline")));
}

// "The DELIGHT Code" from the CC Delight identity deck: the manifesto,
// the team's promise and values. Kept in English, as the team wrote it.
const DELIGHT_PROMISES = [
  ["", "OWNERSHIP", " of every process"],
  ["have ", "FUN", " in what we do"],
  ["make an ", "UNFORGETTABLE", " conference"],
  ["give an ", "EXPERIENCE", " for the best MEMORIES"],
];
function delightCode() {
  return h("section", { class: "dc-app", lang: "en" },
    h("p", { class: "dc-eyebrow" }, "The DELIGHT Code"),
    h("p", { class: "dc-manifesto" },
      ...["Don't just experience the moment.", "Make it memorable.", "Make it meaningful."].map((l) => h("span", {}, l)),
      h("span", { class: "dc-last" }, "Make it ", h("mark", {}, "DELIGHT."))),
    h("h3", { class: "dc-head", lang: getLang() }, t("teamPromise")),
    h("ul", { class: "dc-promises" }, DELIGHT_PROMISES.map(([a, w, b]) => h("li", {}, h("span", {}, a, h("strong", {}, w), b)))),
    h("h3", { class: "dc-head", lang: getLang() }, t("teamValues")),
    h("ul", { class: "dc-values" }, ["Ownership", "Agility", "Community", "Dedication", "Commitment"].map((v) => h("li", {}, v))),
    h("p", { class: "dc-quote" }, "Be the reason someone finds joy in the journey."));
}

function viewTeam(screen) {
  const grid = h("div", { class: "team-grid" }, h("div", { class: "loading" }));
  const extra = h("div");
  const nav = navBar({ title: t("team"), back: "/home" });
  screen.append(nav, teamMasthead(), grid, delightCode(), extra);
  api("GET", "/api/team").then(({ team, organizers, canEdit }) => {
    if (canEdit) nav.lastChild.replaceWith(h("a", { href: "/team/edit", "data-link": true, class: "nav-action" }, t("edit")));
    if (!team.length && !organizers.length) return grid.replaceChildren(h("p", { class: "empty" }, t("teamEmpty")));
    grid.replaceChildren(
      ...team.map((m, i) =>
        h("button", { type: "button", class: "team-card" + (i === 0 ? " lead" : ""), onclick: () => teamSheet(m) },
          teamAvatar(m, "avatar-xl"),
          h("span", { class: "team-name" }, m.name),
          h("span", { class: "team-title", lang: m.role ? "en" : null }, m.role || t("organizer")))
      )
    );
    extra.replaceChildren(
      ...(organizers.length
        ? [
            h("h2", { class: "group-header" }, t("teamOthers")),
            h("div", { class: "team-grid" }, organizers.map((p) =>
              h("button", { type: "button", class: "team-card", onclick: () => openPerson(p.id) },
                avatar(p, "avatar-xl"),
                h("span", { class: "team-name" }, p.name),
                h("span", { class: "team-title" }, p.title || t("organizer"))))),
          ]
        : [])
    );
  }).catch((e) => grid.replaceChildren(h("p", { class: "empty" }, errText(e))));
}

function viewTeamEdit(screen) {
  if (state.user.role !== "admin") return go("/team", { replace: true });
  let rows = [];
  const list = h("div", { class: "team-edit" }, h("div", { class: "loading" }));
  const save = h("button", { type: "button", class: "btn btn-filled" }, t("save"));
  const input = (r, k, label, attrs = {}) => {
    const el = h("input", { type: "text", value: r[k] || "", maxlength: attrs.maxlength || 60, autocapitalize: attrs.type ? "off" : null, spellcheck: attrs.type ? "false" : null, inputmode: attrs.type === "email" ? "email" : attrs.type === "url" ? "url" : null, placeholder: attrs.placeholder || "", oninput: (e) => (r[k] = e.target.value) });
    return h("label", { class: "field" }, h("span", { class: "field-label" }, label), el);
  };
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    [rows[i], rows[j]] = [rows[j], rows[i]];
    draw();
  };
  const draw = () => {
    list.replaceChildren(
      ...rows.map((r, i) =>
        h("div", { class: "group team-edit-row" },
          h("div", { class: "team-edit-head" },
            teamAvatar(r, "avatar-sm"),
            h("strong", {}, r.name || "—"),
            h("span", { class: "team-edit-tools" },
              h("button", { type: "button", class: "btn btn-small btn-muted", "aria-label": t("teamUp"), disabled: i === 0, onclick: () => move(i, -1) }, "↑"),
              h("button", { type: "button", class: "btn btn-small btn-muted", "aria-label": t("teamDown"), disabled: i === rows.length - 1, onclick: () => move(i, 1) }, "↓"),
              h("button", { type: "button", class: "btn btn-small btn-muted destructive", onclick: () => { rows.splice(i, 1); draw(); } }, t("teamRemove")))),
          input(r, "name", t("name")),
          input(r, "role", t("teamRole"), { maxlength: 40, placeholder: "CCVP IT" }),
          input(r, "dept", t("teamDept"), { maxlength: 40 }),
          input(r, "email", t("email"), { maxlength: 120, type: "email", placeholder: "name@aiesec.org.tr" }),
          input(r, "telegram", "Telegram", { maxlength: 40, type: "text", placeholder: "@kullanici" }),
          input(r, "linkedin", "LinkedIn", { maxlength: 200, type: "url", placeholder: "https://www.linkedin.com/in/…" }),
          input(r, "instagram", "Instagram", { maxlength: 31, type: "text", placeholder: "@kullanici" }))
      ),
      h("button", { type: "button", class: "btn btn-tinted", onclick: () => { rows.push({ id: "", name: "", role: "", dept: "" }); draw(); list.lastElementChild.previousElementSibling?.querySelector("input")?.focus(); } }, t("teamAdd"))
    );
  };
  save.addEventListener("click", async () => {
    save.disabled = true;
    try {
      const { team } = await api("POST", "/api/team", { team: rows });
      if (team.length < rows.length) toast(t("teamNameMissing"));
      else toast(t("teamSaved"));
      go("/team");
    } catch (err) {
      toast(errText(err));
      save.disabled = false;
    }
  });
  screen.append(navBar({ title: t("teamEdit"), back: "/team" }), h("p", { class: "fineprint" }, t("teamEditHint")), list, h("div", { class: "team-edit-save" }, save));
  api("GET", "/api/team").then(({ team }) => {
    rows = team.map(({ uid, ...m }) => (m.photo && !m.photo.startsWith("/team/") ? { ...m, photo: undefined } : m));
    draw();
  }).catch((e) => list.replaceChildren(h("p", { class: "empty" }, errText(e))));
}

async function loadAnnouncements() {
  if (!state.announcements) state.announcements = (await api("GET", withFresh("/api/announcements"))).announcements;
  return state.announcements;
}
async function latestAnnouncement() {
  const list = await loadAnnouncements();
  const now = Date.now();
  // Prefer the nearest open deadline, otherwise the newest post.
  const open = list.filter((a) => a.deadline && deadlineMs(a.deadline) > now).sort((a, b) => deadlineMs(a.deadline) - deadlineMs(b.deadline));
  return open[0] || list[0] || null;
}
// Deadlines are entered in Türkiye time.
const deadlineMs = (v) => Date.parse(v + ":00+03:00");
function deadlineText(a) {
  if (!a.deadline) return "";
  const ms = deadlineMs(a.deadline);
  const when = new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }).format(ms);
  const left = ms - Date.now();
  return `${t("deadline")}: ${when} · ${left > 0 ? t("timeLeft", { t: fmtDuration(left) }) : t("deadlinePassed")}`;
}
function announcementBanner(a) {
  const closed = a.deadline && deadlineMs(a.deadline) <= Date.now();
  return h("a", { href: "/info", "data-link": true, class: "ann-banner" + (closed ? " closed" : "") },
    icon("megaphone", "ann-icon"),
    h("span", { class: "row-text" }, h("span", { class: "ann-title" }, a.title), h("span", { class: "ann-sub" }, deadlineText(a) || a.body)),
    icon("chevron", "row-chevron"));
}

function viewInfo(screen) {
  const list = h("div", { class: "ann-list" }, h("div", { class: "loading" }));
  const admin = state.user.role === "admin";
  screen.append(navBar({ title: t("announcements"), back: "/home" }));
  if (admin) {
    const title = h("input", { type: "text", maxlength: 120, required: true, "aria-label": t("annTitle") });
    const body = h("textarea", { rows: 3, maxlength: 1000, "aria-label": t("annBody") });
    const deadline = h("input", { type: "datetime-local", "aria-label": t("deadline") });
    const btn = h("button", { type: "submit", class: "btn btn-filled" }, t("post"));
    // Everyone, or only delegates from the countries picked here (countries
    // come from the committees in delegates' profiles).
    let target = "all";
    const picked = new Set();
    const countryBox = h("div", { class: "ann-countries", hidden: true }, h("div", { class: "loading" }));
    const drawCountries = (people) => {
      const counts = new Map();
      for (const p of people) {
        if (p.role === "admin" || String(p.id).startsWith("demo-")) continue;
        const c = countryOf(p.entity)?.code;
        if (c) counts.set(c, (counts.get(c) || 0) + 1);
      }
      const names = regionNames();
      const list = [...counts].map(([code, n]) => ({ code, n, name: names.of(code) || code })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, locale()));
      if (!list.length) return countryBox.replaceChildren(h("p", { class: "row-label" }, t("annNoCountries")));
      countryBox.replaceChildren(h("div", { class: "chips", role: "group", "aria-label": t("annCountries") }, list.map((c) => {
        const b = h("button", { type: "button", class: "chip" + (picked.has(c.code) ? " on" : ""), "aria-pressed": String(picked.has(c.code)) }, `${flag(c.code)} ${c.name}`, h("span", { class: "chip-n" }, c.n));
        b.addEventListener("click", () => {
          picked.has(c.code) ? picked.delete(c.code) : picked.add(c.code);
          b.classList.toggle("on", picked.has(c.code));
          b.setAttribute("aria-pressed", String(picked.has(c.code)));
        });
        return b;
      })));
    };
    let peopleLoaded = false;
    const audience = segmented([["all", t("annEveryone")], ["some", t("annCountries")]], target, (v) => {
      target = v;
      countryBox.hidden = v !== "some";
      if (v === "some" && !peopleLoaded) {
        peopleLoaded = true;
        api("GET", "/api/people").then((d) => drawCountries(d.people)).catch((err) => countryBox.replaceChildren(h("p", { class: "row-label" }, errText(err))));
      }
    }, t("annAudience"));
    screen.append(h("form", { class: "admin", onsubmit: async (e) => {
      e.preventDefault();
      if (target === "some" && !picked.size) return toast(t("annNoCountry"));
      btn.disabled = true;
      try {
        const r = await api("POST", "/api/announcements", { title: title.value, body: body.value, deadline: deadline.value, countries: target === "some" ? [...picked] : [] });
        e.target.reset();
        state.announcements = null;
        draw();
        toast(t("annReach", { n: r.reach ?? 0 }));
      } catch (err) {
        toast(errText(err));
      } finally {
        btn.disabled = false;
      }
    } },
      h("h2", { class: "group-header" }, `${t("organizer")} · ${t("newAnnouncement")}`),
      h("div", { class: "group" },
        h("label", { class: "field" }, h("span", { class: "field-label" }, t("annTitle")), title),
        h("label", { class: "field field-stack" }, h("span", { class: "field-label" }, t("annBody")), body),
        h("label", { class: "field" }, h("span", { class: "field-label" }, t("deadline")), deadline),
        h("div", { class: "field field-stack" }, h("span", { class: "field-label" }, t("annAudience")), audience),
        countryBox),
      h("p", { class: "group-footer" }, t("annPushNote")),
      btn));
  }
  screen.append(list);
  const draw = () =>
    loadAnnouncements().then((items) => {
      if (!items.length) return list.replaceChildren(h("p", { class: "empty" }, t("noAnnouncements")));
      list.replaceChildren(
        ...items.map((a) => {
          const closed = a.deadline && deadlineMs(a.deadline) <= Date.now();
          return h("article", { class: "ann" + (a.deadline ? " has-deadline" : "") + (closed ? " closed" : "") },
            a.countries?.length ? h("p", { class: "ann-target" }, icon("globe"), t("annOnlyFor", { c: a.countries.map((c) => `${flag(c)} ${regionNames().of(c) || c}`).join(", ") })) : null,
            a.deadline ? h("p", { class: "ann-deadline" }, icon("clock"), deadlineText(a)) : null,
            h("h2", { class: "ann-title" }, a.title),
            a.body ? h("p", { class: "ann-body" }, a.body) : null,
            h("p", { class: "ann-meta" }, `${a.by} · ${fmtTime(a.at)}${a.titleOriginal || a.bodyOriginal ? " · " + t("translatedFrom") : ""}`),
            admin ? h("button", { type: "button", class: "link-btn destructive", onclick: async () => {
              await api("POST", `/api/announcements/${a.id}/delete`).catch((e) => toast(errText(e)));
              state.announcements = null;
              draw();
            } }, t("delete")) : null);
        })
      );
    }).catch((e) => list.replaceChildren(h("p", { class: "empty" }, errText(e))));
  draw();
  const onUpdate = () => draw();
  window.addEventListener("announcements-updated", onUpdate);
  return () => window.removeEventListener("announcements-updated", onUpdate);
}

function viewRequests(screen) {
  const admin = state.user.role === "admin";
  let kind = "request";
  const text = h("textarea", { rows: 4, maxlength: 1000, required: true, placeholder: t("requestPlaceholder"), "aria-label": t("newRequest") });
  const btn = h("button", { type: "submit", class: "btn btn-filled" }, t("send"));
  const list = h("div", { class: "req-list" }, h("div", { class: "loading" }));
  screen.append(
    navBar({ title: t("requests"), back: "/home" }),
    h("form", { onsubmit: async (e) => {
      e.preventDefault();
      btn.disabled = true;
      try {
        await api("POST", "/api/requests", { kind, text: text.value });
        text.value = "";
        toast(t("sent"));
        draw();
      } catch (err) {
        toast(errText(err));
      } finally {
        btn.disabled = false;
      }
    } },
      h("h2", { class: "group-header" }, t("newRequest")),
      h("div", { class: "group" },
        h("div", { class: "field field-stack" }, segmented(["request", "complaint", "lost"].map((k) => [k, t("kind_" + k)]), kind, (v) => (kind = v), t("newRequest"))),
        h("label", { class: "field field-stack" }, text)),
      h("p", { class: "group-footer" }, t("requestHint")),
      btn),
    h("h2", { class: "group-header" }, admin ? t("allRequests") : t("myRequests")),
    list
  );
  const card = (q) => {
    const reply = admin ? h("textarea", { rows: 2, maxlength: 1000, placeholder: t("replyPlaceholder"), "aria-label": t("reply") }, q.replyOriginal || q.reply || "") : null;
    const update = async (patch) => {
      try {
        await api("POST", "/api/requests/" + q.id, patch);
        toast(t("saved"));
        draw();
      } catch (err) {
        toast(errText(err));
      }
    };
    return h("article", { class: "req" + (q.status === "done" ? " done" : "") },
      h("div", { class: "req-head" },
        h("span", { class: "req-kind kind-" + q.kind }, t("kind_" + q.kind)),
        h("span", { class: "status " + (q.status === "done" ? "status-done" : "status-open") }, t("req_" + q.status)),
        h("span", { class: "req-time" }, fmtTime(q.at))),
      admin ? h("p", { class: "req-from" }, [q.name, q.entity].filter(Boolean).join(" · ")) : null,
      h("p", { class: "req-text" }, q.text),
      q.textOriginal ? h("p", { class: "fineprint" }, t("translatedFrom")) : null,
      !admin && q.reply ? h("div", { class: "req-reply" }, h("span", { class: "row-label" }, `${t("reply")} · ${q.replyBy || t("organizer")}`), h("p", {}, q.reply)) : null,
      admin
        ? h("div", { class: "req-admin" }, reply,
            h("div", { class: "req-actions" },
              h("button", { type: "button", class: "btn btn-tinted", onclick: () => update({ reply: reply.value }) }, t("reply")),
              h("button", { type: "button", class: "btn btn-plain", onclick: () => update({ status: q.status === "done" ? "open" : "done" }) }, q.status === "done" ? t("reopen") : t("markDone"))))
        : null);
  };
  const draw = () =>
    api("GET", "/api/requests").then(({ requests }) => {
      if (!requests.length) return list.replaceChildren(h("p", { class: "empty" }, t("noRequests")));
      list.replaceChildren(...requests.map(card));
    }).catch((e) => list.replaceChildren(h("p", { class: "empty" }, errText(e))));
  draw();
  const onUpdate = () => draw();
  window.addEventListener("requests-updated", onUpdate);
  return () => window.removeEventListener("requests-updated", onUpdate);
}

// ------------------------------------------------------------------ boot

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  state.installPrompt = e;
});

function offlineBanner() {
  let el = document.querySelector(".offline");
  if (navigator.onLine && !state.netDown) return el?.remove();
  const at = state.user ? offRead("sync")?.data : 0;
  const text = at ? t("offlineAt", { t: fmtStamp(at) }) : t("offline");
  if (!el) document.body.prepend(h("div", { class: "offline", role: "status" }, text));
  else el.textContent = text;
}
window.addEventListener("online", () => {
  offlineBanner();
  // Back online: fetch fresh copies so the banner clears and screens update.
  if (state.user) api("GET", "/api/me").catch(() => {});
});
window.addEventListener("offline", offlineBanner);

// Organizer panel and the waiting screen live in admin.js.
const ADMIN = makeAdmin({
  h, api, toast, errText, navBar, icon, avatar, go, state, render, positionSelect, posLabel, haptic, langSwitch, wordmark,
  onApproved: (user) => afterAuth(user).then(() => refreshConversations().catch(() => {})),
  onLogout: () => ADMIN_LOGOUT(),
});
function ADMIN_LOGOUT() {
  return signOut();
}
// Sign-out leaves nothing of this account on the phone: this device stops
// getting its notifications (asked before the session ends, while the server
// still knows who is asking), and saved copies and caches are wiped.
async function signOut() {
  await withTimeout(pushUnsubscribe(), 4000).catch(() => {});
  await api("POST", "/api/auth/logout").catch(() => {});
  stopStream();
  dropCopies();
  await clearDeviceData();
  Object.assign(state, { user: null, agenda: null, conversations: null, unread: 0, announcements: null, plan: null, contacts: null });
  go("/welcome", { replace: true });
}
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);

const CARD = makeCard({
  t, offSave, offRead, savedStamp, h, api, toast, errText, icon, state, navBar, avatar, loadScript, go, openScanner, gcSheet, haptic, celebrate, posLabel, locale,
});

const TRANSFER = makeTransfer({
  t, offSave, offRead, savedStamp, h, api, toast, errText, icon, state, navBar, avatar, go, gcSheet, haptic, posLabel, locale, openPerson,
});

const ROSTER = makeRoster({ h, api, toast, errText, navBar, icon, go, state, posLabel, haptic, adminText });

const SECURITY = makeSecurity({
  h, api, toast, errText, icon, state, render: () => render(), gcSheet, wordmark, langSwitch, avatar, loadScript, saveUser, haptic,
  onLogout: () => ADMIN_LOGOUT(),
  onReady: (user) => afterAuth(user).then(() => refreshConversations().catch(() => {})),
});

function saveUser(u) {
  try {
    if (u) localStorage.setItem("user", JSON.stringify(u));
    else localStorage.removeItem("user");
  } catch {}
}

function showFirstScreen() {
  offlineBanner();
  if (here() === "/" || here() === "/index.html") history.replaceState({}, "", withBase(state.user ? "/home" : "/welcome"));
  render();
}

async function boot() {
  applyTheme(getThemePref());
  setLang(detectLang());
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem("user"));
  } catch {}
  // Signed in before: draw the app at once from the saved profile and check
  // the session in the background, so opening the app never waits for the
  // server (or for a sleeping function to start up).
  const fast = !!(saved?.id && ready(saved));
  if (fast) {
    state.user = saved;
    setLang(saved.lang);
    showFirstScreen();
    startStream();
    pushResync();
    refreshConversations().catch(() => {});
  }
  let user = null;
  let err = null;
  try {
    ({ user } = await api("GET", "/api/me"));
  } catch (e) {
    err = e;
  }
  if (fast) {
    // Offline or a server hiccup: keep going with the saved profile.
    if (!user && err?.status !== 401) return;
    if (!user) {
      stopStream();
      state.user = null;
      saveUser(null);
      return go("/welcome", { replace: true });
    }
    const redraw = user.lang !== saved.lang || user.role !== saved.role || !ready(user);
    state.user = user;
    saveUser(user);
    if (redraw) {
      setLang(user.lang);
      if (!ready(user)) stopStream();
      render();
    }
    if (user.mustChange) SECURITY.passwordSheet({ forced: true });
    return;
  }
  if (user) {
    state.user = user;
    setLang(user.lang);
    if (user.mustChange) setTimeout(() => SECURITY.passwordSheet({ forced: true }), 0);
    if (ready(user)) {
      startStream();
      pushResync();
      refreshConversations().catch(() => {});
    }
  } else if (err?.code === "network") {
    // Offline but signed in before: keep the last known profile so the
    // saved agenda and map still open.
    state.user = saved;
  }
  saveUser(state.user);
  showFirstScreen();
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
  // The worker serves saved files first, so the first open after a release
  // still runs the old code. When the new worker takes over, reload once
  // (or wait until the app is in the background if someone is typing).
  const hadWorker = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadWorker || reloading) return;
    const reload = () => {
      if (reloading) return;
      reloading = true;
      location.reload();
    };
    if (!document.activeElement?.matches?.("input, textarea, select, [contenteditable]")) reload();
    else document.addEventListener("visibilitychange", () => document.hidden && reload(), { once: true });
  });
}

boot();
