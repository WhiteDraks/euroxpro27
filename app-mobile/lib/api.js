// ============================================================
// Delegate app API (served under /api/app/*).
// Accounts, live agenda, chat with automatic translation, and a cheap
// "sync" call the app polls for new messages and agenda changes
// (Vercel functions can't hold open connections between instances).
// ============================================================
import { createHash, randomBytes, scrypt, scryptSync, timingSafeEqual } from "crypto";
import { promisify } from "util";
import seed from "./agenda-seed.js";
import teamSeed from "./team-seed.js";
import { ALL_CODES, countryOf } from "../public/countries.js";
import { cmd, hashToObject, isConfigured, parse, pipe } from "./kv.js";
import { LANGS, isLang, peekMany, providerName, translate } from "./translate.js";
import { approvalEnabled, provider as mailProvider, sendApprovedEmail, sendMail, sendResetEmail, sendSignupDigest, sendSignupEmail, signupRecipients } from "./mail.js";
import { hasSubscription, publicKey, pushers, removeSubscription, saveSubscription, sendToUser, validSubscription } from "./push.js";
import { turnstileSiteKey, verifyTurnstile } from "./security.js";
import { ROSTER_MAX, cleanEntry, parseRoster, toCsv } from "./roster.js";
import { MERCH_KVKK_VERSION, changeMail, cleanOrder, itemOf, liveCatalogue, merchOriginAllowed, merchRecipients, orderSheets, sheetFileName } from "./merch.js";
import { xlsx } from "./xlsx.js";

// Run work after the response is sent. On Vercel the platform's request
// context keeps the function alive until it is done (same mechanism the
// @vercel/functions package uses); elsewhere the promise simply runs on.
function background(fn) {
    const p = fn().catch((e) => console.error("[delegate bg]", e));
    const ctx = globalThis[Symbol.for("@vercel/request-context")]?.get?.();
    ctx?.waitUntil?.(p);
}
// Small per-instance cache for answers everyone shares (user lists, the
// quest board, the world map). A warm function instance serves a crowd from
// memory for a few seconds instead of reading storage on every request.
const memo = new Map();
function cached(key, ms, fn) {
    const hit = memo.get(key);
    if (hit && Date.now() - hit.at < ms)
        return hit.p;
    const p = fn();
    if (memo.size > 500)
        for (const [k, v] of memo)
            if (Date.now() - v.at > 5 * 60000)
                memo.delete(k);
    memo.set(key, { at: Date.now(), p });
    p.catch(() => memo.delete(key));
    return p;
}
const forget = (...keys) => keys.forEach((k) => memo.delete(k));
class HttpError extends Error {
    status;
    constructor(status, code) {
        super(code);
        this.status = status;
    }
}
const SESSION_DAYS = 30;
const GENERAL = "general";
const MAX_MESSAGE = 2000;
const EVENTS_KEPT = 300;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const adminEmails = () => (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
// ------------------------------------------------------------ helpers
const newId = () => randomBytes(9).toString("base64url");
const sha256 = (s) => createHash("sha256").update(s).digest("hex");
// Compares two secrets in constant time (hashing first evens out the length).
const safeEq = (a, b) => timingSafeEqual(Buffer.from(sha256(String(a ?? "")), "hex"), Buffer.from(sha256(String(b ?? "")), "hex"));
// The scheduler's secret, as ?key= or "Authorization: Bearer". Open while
// CRON_SECRET is unset (the jobs it guards are harmless and run at most once).
const cronAllowed = (req, url) => {
    const secret = process.env.CRON_SECRET;
    if (!secret)
        return true;
    const bearer = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") || "")?.[1] || "";
    return safeEq(url.searchParams.get("key") || bearer, secret);
};
function hashPassword(password, salt = randomBytes(16).toString("hex")) {
    return { hash: scryptSync(password, salt, 64).toString("hex"), salt };
}
// Same hash as hashPassword, but off the main thread, so a burst of sign-ins
// doesn't stall every other request on the same function instance.
const scryptAsync = promisify(scrypt);
async function hashPasswordAsync(password, salt = randomBytes(16).toString("hex")) {
    return { hash: (await scryptAsync(password, salt, 64)).toString("hex"), salt };
}
async function checkPassword(password, u) {
    const { hash } = await hashPasswordAsync(password, u.salt);
    return timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(u.passHash, "hex"));
}
const DUMMY = hashPassword(randomBytes(12).toString("hex"));
// Passwords people guess first, and ones that are just the e-mail name.
const COMMON = new Set(["12345678", "123456789", "1234567890", "password", "password1", "qwertyui", "qwerty123", "11111111", "00000000", "12341234", "abcd1234", "iloveyou", "sifre123", "parola123", "aiesec123", "aiesec2027", "euroxpro", "euroxpro27", "euroxpro2027", "antalya07", "galatasaray", "fenerbahce", "besiktas1903", "trabzonspor"]);
function weakPassword(password, email) {
    const p = password.toLowerCase();
    const name = email.toLowerCase().split("@")[0];
    return COMMON.has(p) || /^(.)\1+$/.test(p) || (name.length >= 4 && p.includes(name));
}
function json(data, status = 200, headers = {}) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store", ...headers },
    });
}
const clean = (v, max) => String(v ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max);
function cookie(req, name) {
    for (const part of (req.headers.get("cookie") || "").split(";")) {
        const i = part.indexOf("=");
        if (i > 0 && part.slice(0, i).trim() === name)
            return decodeURIComponent(part.slice(i + 1).trim());
    }
    return null;
}
function sessionCookie(token, maxAge) {
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    return `exs=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}
function clientIp(req) {
    // Vercel sets x-real-ip itself; it is not taken from the client.
    return (req.headers.get("x-real-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0]).trim() || "local";
}
// Per-IP limits for sign-up (per hour) and sign-in (per 15 min). Generous
// because a venue's Wi-Fi puts hundreds of phones behind one address;
// raise them on Vercel if the whole congress shares one connection.
const IP_LIMIT = { register: Number(process.env.RATE_IP_REGISTER) || 3000, login: Number(process.env.RATE_IP_LOGIN) || 3000 };
// One change at a time per key: two taps at once (or a script sending many
// requests together) must not both read the same balance and both spend it.
async function withLock(key, fn) {
    const lock = "dlock:" + key;
    if ((await cmd("SET", lock, "1", "EX", 10, "NX")) !== "OK")
        throw new HttpError(409, "busy");
    try {
        return await fn();
    }
    finally {
        await cmd("DEL", lock).catch(() => { });
    }
}
async function limited(key, max, windowSec) {
    // INCR and TTL in one round trip. A counter left without an expiry
    // (say the function stopped between the two calls) would lock someone
    // out for good, so any counter without one gets it here.
    const [n, ttl] = await pipe(["INCR", "drl:" + key], ["TTL", "drl:" + key]);
    if (Number(ttl) < 0)
        await cmd("EXPIRE", "drl:" + key, windowSec);
    return Number(n) > max;
}
// E-mail goes out through a provider with a daily free quota (Resend 100,
// Gmail 500), so the app keeps its own count and stops a little before it.
async function mailQuota(n) {
    const kind = mailProvider();
    if (!kind || n <= 0)
        return 0;
    const max = Number(process.env.MAIL_DAILY_MAX) || (kind === "smtp" ? 450 : 95);
    const key = "dmail:" + new Date().toISOString().slice(0, 10);
    const used = Number(await cmd("INCRBY", key, n));
    if (used === n)
        await cmd("EXPIRE", key, 2 * 86400);
    return Math.max(0, Math.min(n, max - (used - n)));
}
const appAddress = (req) => (process.env.APP_URL || pushSubject(req)).replace(/\/+$/, "");
// "Your account is approved" e-mails, a few at a time, within the quota.
async function mailApproved(users, appUrl) {
    if (!approvalEnabled())
        return;
    const list = users.filter((u) => !u.demo && u.email);
    const allowed = await mailQuota(list.length);
    if (allowed < list.length)
        console.warn(`[delegate mail] approval e-mails over the daily limit: ${list.length - allowed} skipped`);
    const queue = list.slice(0, allowed);
    const worker = async () => {
        for (let u; (u = queue.shift());)
            await sendApprovedEmail(u, appUrl).catch((e) => console.error("[delegate mail]", e.message));
    };
    await Promise.all(Array.from({ length: Math.min(4, queue.length) }, worker));
}
const DIGEST_SEC = 900;
async function flushSignupDigest(appUrl) {
    if ((await cmd("SET", "dsignlock", "1", "EX", DIGEST_SEC, "NX")) !== "OK")
        return;
    const [ids] = await pipe(["LRANGE", "dsignq", 0, 199], ["DEL", "dsignq"]);
    const users = await usersByIds(ids || []);
    if (!users.length) {
        await cmd("DEL", "dsignlock"); // nothing sent: the next sign-up may e-mail at once
        return;
    }
    if (!(await mailQuota(1)))
        return console.warn(`[delegate mail] daily limit reached: sign-up e-mail for ${users.length} skipped`);
    await (users.length === 1 ? sendSignupEmail(users[0], appUrl) : sendSignupDigest(users, appUrl, ids.length)).catch((e) => console.error("[delegate mail]", e.message));
}
// Sign-ups that arrived during the quiet 15 minutes go out from here (called
// by syncs, at most once a minute per instance, and by the health check).
let digestCheckedAt = 0;
function maybeFlushDigest(req) {
    if (Date.now() - digestCheckedAt < 60000)
        return;
    digestCheckedAt = Date.now();
    const appUrl = appAddress(req);
    background(async () => {
        if (Number(await cmd("LLEN", "dsignq")) > 0)
            await flushSignupDigest(appUrl);
    });
}
async function readJson(req, max = 32 * 1024) {
    const text = await req.text();
    if (text.length > max)
        throw new HttpError(413, "too_large");
    if (!text)
        return {};
    try {
        const v = JSON.parse(text);
        return v && typeof v === "object" ? v : {};
    }
    catch {
        throw new HttpError(400, "bad_json");
    }
}
// Small set of avatar emojis people can pick in their profile.
const EMOJIS = ["😀", "😎", "🤓", "🥳", "🤩", "😇", "🦊", "🐼", "🦁", "🐯", "🐬", "🦉", "🌞", "🌊", "🌴", "🍉", "☕", "🎧", "🎨", "⚽", "🚀", "🌍", "🌷", "🧿"];
// Delegate positions, as the 2024 app grouped people and agendas.
const POSITIONS = ["MCPc", "MCPe", "MCVP", "LCP", "LCVP", "Other"];
const publicUser = (u) => ({ id: u.id, name: u.name, entity: u.entity || "", lang: u.lang, role: u.role, emoji: u.emoji || "", photo: u.photoV ? `/api/photo/${u.id}?v=${u.photoV}` : "", position: u.position || "", title: u.role === "admin" ? u.title || "" : "" });
const me = (u) => ({ ...publicUser(u), look: u.look || null, email: u.email, bio: u.bio || "", meet: u.meet !== false, status: statusOf(u), mustChange: !!u.mustChange, phone: u.card?.phone || "", sharePhone: u.card?.sharePhone === true });
// Account status. Accounts made before sign-up approval existed have no
// status and count as active. Organizers are always active.
const STATUSES = ["pending", "active", "suspended", "rejected"];
const statusOf = (u) => (u.role === "admin" ? "active" : STATUSES.includes(u.status) ? u.status : "active");
const isActive = (u) => statusOf(u) === "active";
// Who other delegates can see in lists, Meet, the hall and the map.
const listed = (u) => !!u && isActive(u) && !(u.demo && !demoOn());
const isOwner = (u) => adminEmails().includes(String(u.email || "").toLowerCase());
// lite: "load mode" for crowded moments. Phones poll less often, the hall
// refreshes slower and messages that aren't translated yet arrive in the
// original language (no wait on the translator).
// rosterApprove: sign-ups whose e-mail is on the delegate roster skip the
// wait. Off by default, because e-mail addresses are not verified.
const SETTINGS_DEFAULT = { approval: true, signups: true, lite: false, rosterApprove: false, plenaryChat: true };
// Keep in step with KVKK_VERSION in public/kvkk.js.
const KVKK_VERSION = "2026-12-02b";
async function loadSettings() {
    return { ...SETTINGS_DEFAULT, ...(parse(await cmd("GET", "dset")) || {}) };
}
// Read on every sync, so shared per instance for 5 s.
const settingsNow = () => cached("settings", 5000, loadSettings);
const liteNow = async () => (await settingsNow().catch(() => SETTINGS_DEFAULT)).lite === true;
// True once per install: the first ADMIN_EMAILS sign-up, when no organizer exists yet.
async function bootstrapOwner(id) {
    if ((await cmd("SET", "downer", id, "NX")) !== "OK")
        return false;
    return !(await allUsers()).some((x) => x.role === "admin");
}
function needAdmin(u) {
    if (u.role !== "admin")
        throw new HttpError(403, "forbidden");
}
async function getUser(id) {
    return parse(await cmd("GET", "du:" + id));
}
async function saveUser(u) {
    // Block lists live in their own sets (dblk:/dblkby:), never in the record:
    // blocking someone must not rewrite that person's record, where a parallel
    // save could undo their password change or "sign out everywhere".
    const { blocked: _b, blockedBy: _bb, ...rec } = u;
    await pipe(["SET", "du:" + u.id, JSON.stringify(rec)], usersChanged(u.id));
    forget("listed", "hall", "world", "qboard");
}
// ------------------------------------------------------------ shared "pulse"
// One small storage read per instance every 2 s, shared by every request on
// it: the time of the latest event (what /api/sync compares against) and
// which accounts changed since the last look. Reads of a person's own
// account are then answered from this instance's memory, and any change to
// an account (password, sign-out, suspension, block, profile) reaches every
// instance within about 2 s.
const USER_CHANGES = "duch";
const PULSE_MS = 2000;
let pulseP = null;
let pulseAt = 0;
let pulseOkAt = 0;
// Goes into the same pipeline as the write, so the two can't drift apart.
function usersChanged(...ids) {
    const now = Date.now();
    for (const id of ids)
        userMemo.delete(id);
    return ["ZADD", USER_CHANGES, ...ids.flatMap((id) => [now, id])];
}
function pulse(force = false) {
    const now = Date.now();
    if (pulseP && now - pulseAt < (force ? 500 : PULSE_MS))
        return pulseP;
    pulseAt = now;
    // Changes are looked up a little further back than the last look, so
    // clocks a few seconds apart between instances don't hide one.
    const since = pulseOkAt ? pulseOkAt - 5000 : now;
    const trim = now - changesTrimmed > 60000;
    if (trim)
        changesTrimmed = now;
    const p = pipe(["GET", "devat"], ["ZRANGEBYSCORE", USER_CHANGES, since, "+inf"], ...(trim ? [["ZREMRANGEBYSCORE", USER_CHANGES, "-inf", now - 15 * 60000]] : [])).then(([at, ids]) => {
        // Away for longer than the change list is kept: start over.
        if (!pulseOkAt || now - pulseOkAt > 10 * 60000)
            userMemo.clear();
        else
            for (const id of ids || [])
                userMemo.delete(String(id));
        pulseOkAt = now;
        return { devat: Number(at) || 0 };
    });
    p.catch(() => {
        if (pulseP === p)
            pulseP = null;
    });
    pulseP = p;
    return p;
}
let changesTrimmed = 0;
// A client that just heard "X changed" passes the event time (?v=), so a
// shared copy made before that event is not used for it. The time is
// capped at the newest event this instance knows of, so a made-up ?v=
// can't force a rebuild on every request.
async function freshAfter(url) {
    const v = Number(url.searchParams.get("v")) || 0;
    if (v <= 0)
        return 0;
    let { devat } = await pulse();
    if (v > devat)
        ({ devat } = await pulse(true));
    return Math.min(v, devat);
}
// Like cached(), but a copy started less than 1.5 s after `after` (a
// change's time, which is set just before it is written) is made again.
function cachedSince(key, ms, after, fn) {
    const hit = memo.get(key);
    if (hit && Date.now() - hit.at < ms && hit.at >= after + 1500)
        return hit.p;
    const p = fn();
    memo.set(key, { at: Date.now(), p });
    p.catch(() => memo.delete(key));
    return p;
}
// Session token -> "<id>.<version>", kept per instance for 10 minutes so
// each poll costs one storage read less. A signed-out token is listed in the
// account's "rev" list for twice that, and account changes reach every
// instance through the pulse, so it stops working at once anyway. The user record itself comes from
// accountOf() below: fresh for every change, and for reads a copy that is
// dropped within about 2 s of any change to the account (password reset,
// suspension, sign-out), so those still take effect right away.
const SESSION_MEMO_MS = 10 * 60000;
const sessions = new Map();
async function currentUser(req) {
    const token = cookie(req, "exs");
    if (!token)
        return null;
    const key = sha256(token);
    const hit = sessions.get(key);
    let v = hit && Date.now() - hit.at < SESSION_MEMO_MS ? hit.v : null;
    if (!v) {
        v = (await cmd("GET", "ds:" + key));
        if (!v)
            return null;
        if (sessions.size > 20000)
            sessions.clear();
        sessions.set(key, { v, at: Date.now() });
    }
    // "<id>.<session version>": a new password bumps the version, so every
    // session opened with the old one stops working at once.
    const [id, ver = "0"] = String(v).split(".");
    // Right after the person changed something, the app marks its next reads
    // "x-fresh", so they see their own change even on another instance.
    const u = await accountOf(id, req.method === "GET" && !req.headers.get("x-fresh"));
    if (u?.legacyBlocks) {
        const { blk, blkBy } = u.legacyBlocks;
        delete u.legacyBlocks;
        // Older records kept the lists inline: move them to the sets once.
        if (u.blocked?.length || u.blockedBy?.length) {
            await pipe(...(u.blocked || []).flatMap((x) => [["SADD", "dblk:" + id, x], ["SADD", "dblkby:" + x, id]]), ...(u.blockedBy || []).flatMap((x) => [["SADD", "dblkby:" + id, x], ["SADD", "dblk:" + x, id]]));
            blk.push(...(u.blocked || []));
            blkBy.push(...(u.blockedBy || []));
            await saveUser(u);
        }
        u.blocked = [...new Set(blk || [])];
        u.blockedBy = [...new Set(blkBy || [])];
    }
    // A signed-out session can still sit in another instance's memo for up
    // to 10 minutes; the user record lists it until then.
    if (u?.rev?.some((r) => r.k === key.slice(0, 16)))
        return null;
    return u && String(u.sv || 0) === ver ? u : null;
}
// A signed-in person's own record and block lists. Reads (GET) use this
// instance's copy for up to 10 minutes; the pulse above drops a copy within
// about 2 s of the account changing anywhere. If the pulse can't be read,
// storage is read instead. Anything that changes data (POST, PATCH)
// always reads storage, so a write never starts from an old copy.
const USER_MEMO_MS = 10 * 60000;
const userMemo = new Map();
async function accountOf(id, mayUseCopy) {
    if (mayUseCopy && (await pulse().then(() => true, () => false))) {
        const hit = userMemo.get(id);
        if (hit && Date.now() - hit.at < USER_MEMO_MS)
            return structuredClone(hit.u);
    }
    const at = Date.now();
    const [raw, blk, blkBy] = await pipe(["GET", "du:" + id], ["SMEMBERS", "dblk:" + id], ["SMEMBERS", "dblkby:" + id]);
    const u = parse(raw);
    if (!u)
        return null;
    if (u.blocked?.length || u.blockedBy?.length) {
        u.legacyBlocks = { blk: blk || [], blkBy: blkBy || [] };
        return u;
    }
    u.blocked = [...new Set(blk || [])];
    u.blockedBy = [...new Set(blkBy || [])];
    if (userMemo.size > 20000)
        userMemo.clear();
    userMemo.set(id, { u: structuredClone(u), at });
    return u;
}
async function startSession(u, status = 200, extraCookies = []) {
    const token = randomBytes(32).toString("base64url");
    await cmd("SET", "ds:" + sha256(token), `${u.id}.${u.sv || 0}`, "EX", SESSION_DAYS * 86400);
    const res = json({ user: me(u) }, status, { "set-cookie": sessionCookie(token, SESSION_DAYS * 86400) });
    for (const c of extraCookies)
        res.headers.append("set-cookie", c);
    return res;
}
// "Known device": a long-lived random cookie set at each successful sign-in.
// Wrong-password slowdowns for an e-mail address don't apply to a device
// that already signed in to that account, so nobody can lock a delegate
// out just by knowing their e-mail.
const DEVICE_DAYS = 365;
function deviceCookie(req, u) {
    let token = cookie(req, "exd");
    if (!token || !/^[\w-]{20,64}$/.test(token))
        token = randomBytes(24).toString("base64url");
    const hash = sha256(token).slice(0, 32);
    u.devices = [hash, ...(u.devices || []).filter((x) => x !== hash)].slice(0, 10);
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    return `exd=${token}; Path=/api/auth; HttpOnly; SameSite=Lax; Max-Age=${DEVICE_DAYS * 86400}${secure}`;
}
function knownDevice(req, u) {
    const token = cookie(req, "exd");
    return !!token && !!u?.devices?.includes(sha256(token).slice(0, 32));
}
// Wrong passwords (or codes) for one e-mail: the first 5 are free, then each
// try from an unknown device waits 15 s, 30 s, 1 min ... up to 5 min.
const FREE_FAILS = 5;
const failKey = (email) => "dlf:" + sha256(email).slice(0, 32);
async function loginWait(email) {
    const f = parse(await cmd("GET", failKey(email)));
    return f && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 1000) : 0;
}
async function loginFailed(email) {
    const f = parse(await cmd("GET", failKey(email))) || { n: 0, until: 0 };
    f.n += 1;
    if (f.n >= FREE_FAILS)
        f.until = Date.now() + Math.min(300, 15 * 2 ** (f.n - FREE_FAILS)) * 1000;
    await cmd("SET", failKey(email), JSON.stringify(f), "EX", 3600);
}
// ------------------------------------------------------------ chat
const dmId = (a, b) => "dm:" + [a, b].sort().join(":");
function canSee(u, conv) {
    if (conv === GENERAL)
        return true;
    const p = conv.split(":");
    return p[0] === "dm" && p.length === 3 && p.includes(u.id);
}
async function convPeer(u, conv) {
    if (conv === GENERAL)
        return null;
    const other = conv.split(":").slice(1).find((x) => x !== u.id) || u.id;
    return getUser(other);
}
// Messages as one reader sees them: translated into the reader's language.
async function forReader(u, msgs) {
    const needs = msgs.map((m) => m.from !== u.id && m.lang !== u.lang);
    const cached = await peekMany(msgs.map((m, i) => ({ text: m.text, from: needs[i] ? m.lang : u.lang })), u.lang);
    return Promise.all(msgs.map(async (m, i) => {
        const base = { id: m.id, conv: m.conv, from: m.from, fromName: m.fromName, at: m.at, lang: m.lang, original: m.text };
        if (!needs[i])
            return { ...base, text: m.text, translated: false };
        if (cached[i])
            return { ...base, text: cached[i], translated: cached[i] !== m.text };
        if (await liteNow())
            return { ...base, text: m.text, translated: false };
        const r = await translate(m.text, m.lang, u.lang);
        return { ...base, text: r.text, translated: r.translated };
    }));
}
async function pushEvent(e) {
    await pipe(["LPUSH", "dev", JSON.stringify(e)], ["LTRIM", "dev", 0, EVENTS_KEPT - 1], ["SET", "devat", e.at]);
    pulseP = null; // this instance sees its own event at once
}
// ------------------------------------------------------------ agenda
async function loadAgenda() {
    const a = parse(await cmd("GET", "dagenda"));
    if (a)
        return a;
    await cmd("SET", "dagenda", JSON.stringify(seed));
    return JSON.parse(JSON.stringify(seed));
}
// The agenda is written in English (organizer notes in the organizer's own
// language). Missing translations are fetched after the response is sent,
// then the app is told to reload the agenda, so opening it never waits.
async function agendaFor(lang) {
    const a = await loadAgenda();
    const fields = [];
    for (const d of a.days) {
        fields.push({ obj: d, key: "label", from: "en" });
        for (const s of d.sessions) {
            fields.push({ obj: s, key: "title", from: "en" }, { obj: s, key: "description", from: "en" }, { obj: s, key: "location", from: "en" });
            if (s.note)
                fields.push({ obj: s, key: "note", from: s.noteLang || "en" });
        }
    }
    const items = fields.map((f) => ({ text: String(f.obj[f.key] || ""), from: f.from }));
    const hits = await peekMany(items, lang);
    const missing = [];
    fields.forEach((f, i) => {
        const text = items[i].text;
        if (!text || f.from === lang)
            return;
        if (hits[i] != null && hits[i] !== text) {
            f.obj[f.key + "Original"] = text;
            f.obj[f.key] = hits[i];
        }
        else
            missing.push(items[i]);
    });
    if (missing.length) {
        background(async () => {
            const sig = createHash("sha1").update(missing.map((m) => m.text).join("\u0000")).digest("base64url");
            const lock = `dlock:agenda:${lang}:${sig}`;
            const got = (await cmd("SET", lock, "1", "EX", 60, "NX"));
            if (got !== "OK")
                return; // another request is already translating these
            const results = await Promise.all(missing.map((m) => translate(m.text, m.from, lang)));
            await cmd("DEL", lock);
            if (results.some((r) => r.translated))
                await pushEvent({ at: Date.now(), type: "agenda", lang });
        });
    }
    return a;
}
const routes = [];
const route = (method, pattern, h, open = false) => routes.push({ method, re: new RegExp("^" + pattern + "$"), h, open });
route("GET", "health", () => json({ ok: true, storage: isConfigured, translator: providerName() }), true);
// What the sign-up form needs before it is sent (the bot check's public key).
route("GET", "auth/config", () => json({ turnstile: turnstileSiteKey() || null }, 200, { "cache-control": "public, max-age=300" }), true);
route("POST", "auth/register", async ({ req }) => {
    // Per IP, generous: a whole venue on one Wi-Fi (or a mobile carrier) shares an address.
    if (await limited("reg:" + clientIp(req), IP_LIMIT.register, 3600)) {
        secLog("signup_limit", req);
        throw new HttpError(429, "rate_limited");
    }
    const b = await readJson(req);
    if (weakPassword(String(b.password || ""), String(b.email || "")))
        throw new HttpError(400, "password_weak");
    // Bots: a hidden field people never see (bots fill every box), then
    // Cloudflare Turnstile once its keys are set on Vercel.
    if (b.website) {
        secLog("signup_bot", req, { why: "honeypot" });
        throw new HttpError(400, "captcha_failed");
    }
    if (!(await verifyTurnstile(b.captcha, clientIp(req)))) {
        secLog("signup_bot", req, { why: "turnstile" });
        throw new HttpError(400, "captcha_failed");
    }
    const name = clean(b.name, 60);
    const email = clean(b.email, 120).toLowerCase();
    const password = String(b.password || "");
    if (name.length < 2)
        throw new HttpError(400, "name_required");
    if (!EMAIL_RE.test(email))
        throw new HttpError(400, "email_invalid");
    if (password.length < 8 || password.length > 200)
        throw new HttpError(400, "password_short");
    // KVKK: no account without the privacy notice acknowledged and explicit
    // consent to the transfer abroad (hosting, database, translation).
    if (b.kvkk !== true)
        throw new HttpError(400, "kvkk_required");
    if (b.abroad !== true)
        throw new HttpError(400, "abroad_required");
    // Optional phone. Other delegates see it only if they tick "share".
    const phone = phoneIn(b.phone);
    const ownerEmail = adminEmails().includes(email);
    const [settings, reg] = await Promise.all([loadSettings(), rosterEntry(email)]);
    if (!settings.signups && !ownerEmail)
        throw new HttpError(403, "signups_closed");
    const id = newId();
    // SET NX on the e-mail key makes two parallel sign-ups with one address impossible.
    const claimed = await cmd("SET", "de:" + email, id, "NX");
    if (claimed !== "OK")
        throw new HttpError(409, "email_taken");
    // E-mail addresses are not verified, so anyone could sign up with an
    // ADMIN_EMAILS address nobody has used yet. Only the very first organizer
    // of a fresh install becomes one straight away; after that, such an
    // account waits like everyone else, and an organizer has to approve it
    // before the address gives organizer rights (see auth/login).
    const owner = ownerEmail && (await bootstrapOwner(id));
    const { hash, salt } = await hashPasswordAsync(password);
    const user = {
        id,
        email,
        name,
        entity: clean(b.entity, 60),
        position: POSITIONS.includes(b.position) ? b.position : "",
        lang: isLang(b.lang) ? b.lang : "en",
        passHash: hash,
        salt,
        role: owner ? "admin" : "delegate",
        // ADMIN_EMAILS addresses always wait for an organizer, even with approval off.
        status: owner || (!ownerEmail && (!settings.approval || (reg && settings.rosterApprove === true))) ? "active" : "pending",
        createdAt: Date.now(),
        // Proof of consent: which notice version, and when.
        consent: { v: KVKK_VERSION, kvkkAt: Date.now(), abroadAt: Date.now() },
    };
    if (phone)
        user.card = { phone, sharePhone: b.sharePhone === true };
    // On the organizers' delegate roster: official LC, country, position and flight fill in.
    if (reg)
        applyRoster(user, reg);
    const generalCount = (await cmd("LLEN", "dm:" + GENERAL));
    await pipe(["SET", "du:" + id, JSON.stringify(user)], ["SADD", "dusers", id], ["HSET", "dr:" + id, GENERAL, generalCount] // no backlog of "unread" history
    );
    await pushEvent({ at: Date.now(), type: "signup", pending: user.status === "pending" });
    if (reg?.bus)
        background(() => seatFromRoster(req, [[id, reg.bus]]));
    countStat("signup");
    if (user.status === "pending") {
        // Tell the organizers someone is waiting for them.
        const subject = pushSubject(req);
        background(async () => {
            const admins = await organizerIds();
            if (admins.length)
                await notify("messages", subject, (p) => ({ title: pt(p, "signup"), body: pt(p, "signupBody", { n: user.name + (user.entity ? ` · ${user.entity}` : "") }), url: "/admin", tag: "signup" }), admins);
        });
    }
    // E-mail the organizers too (lib/mail.js); best-effort, never blocks
    // sign-up. At most one e-mail per 15 minutes: later sign-ups are
    // gathered into one summary, so a burst of fake accounts can't use up the
    // daily e-mail quota that approval e-mails need.
    const appUrl = appAddress(req);
    background(async () => {
        await cmd("RPUSH", "dsignq", user.id);
        await flushSignupDigest(appUrl);
    });
    return startSession(user, 201);
}, true);
route("POST", "auth/login", async ({ req }) => {
    const b = await readJson(req);
    const email = clean(b.email, 120).toLowerCase();
    if (await limited("login:" + clientIp(req), IP_LIMIT.login, 900)) {
        secLog("login_ip_limit", req);
        throw new HttpError(429, "rate_limited");
    }
    const id = (await cmd("GET", "de:" + email));
    const user = id ? await getUser(id) : null;
    const known = knownDevice(req, user);
    if (!known) {
        const wait = await loginWait(email);
        if (wait) {
            secLog("login_slowed", req, { email: user ? user.email : "", wait });
            return json({ error: "login_wait", wait }, 429, { "retry-after": String(wait) });
        }
    }
    const ok = await checkPassword(String(b.password || ""), user || { passHash: DUMMY.hash, salt: DUMMY.salt });
    if (!user || !ok) {
        if (!known)
            await loginFailed(email);
        secLog("login_failed", req, { email: user ? user.email : "", known: !!user, admin: user?.role === "admin" });
        throw new HttpError(401, "bad_credentials");
    }
    // A password an organizer handed out works for 48 hours only; after
    // that the delegate has to ask for a new one (or use the e-mail link).
    if (user.mustChange && user.tempUntil && user.tempUntil < Date.now()) {
        secLog("login_temp_expired", req, { email: user.email });
        throw new HttpError(401, "temp_expired");
    }
    // Two-step sign-in (authenticator codes) was removed on 2026-11-24:
    // drop what older accounts still carry.
    delete user.totp;
    delete user.totpLast;
    delete user.totpPending;
    await cmd("DEL", failKey(email));
    // Only an account an organizer has approved: an unverified sign-up with
    // an ADMIN_EMAILS address must not promote itself.
    if (adminEmails().includes(user.email) && user.role !== "admin" && isActive(user))
        user.role = "admin";
    const dev = deviceCookie(req, user);
    await saveUser(user);
    // Organizer accounts can approve and delete everyone: tell the owner when
    // one of them is signed in from a phone or computer it hasn't used before.
    if (!known && user.role === "admin" && !user.demo) {
        secLog("admin_new_device", req, { email: user.email });
        const subject = pushSubject(req);
        const when = new Date().toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
        background(() => notify("messages", subject, (p) => ({ title: pt(p, "newLogin"), body: pt(p, "newLoginBody", { t: when }), url: "/profile", tag: "login" }), [user.id]));
    }
    return startSession(user, 200, [dev]);
}, true);
route("POST", "auth/logout", async ({ req }) => {
    const token = cookie(req, "exs");
    if (token) {
        const key = sha256(token);
        sessions.delete(key);
        const v = await cmd("GET", "ds:" + key);
        await cmd("DEL", "ds:" + key);
        // Other instances may still remember this session for a while.
        const u = v ? await getUser(String(v).split(".")[0]) : null;
        if (u) {
            u.rev = [{ k: key.slice(0, 16), at: Date.now() }, ...(u.rev || []).filter((r) => Date.now() - r.at < 2 * SESSION_MEMO_MS)].slice(0, 20);
            await saveUser(u);
        }
    }
    return json({ ok: true }, 200, { "set-cookie": sessionCookie("", 0) });
}, true);
// Sign out every other phone and computer; this device gets a fresh session.
route("POST", "auth/logout-all", async ({ req, user }) => {
    user.sv = (user.sv || 0) + 1;
    user.rev = [];
    await saveUser(user);
    secLog("logout_all", req, { email: user.email });
    return startSession(user);
}, "any");
// ------------------------------------------------------------ passwords
function checkNewPassword(password, email) {
    if (password.length < 8 || password.length > 200)
        throw new HttpError(400, "password_short");
    if (weakPassword(password, email))
        throw new HttpError(400, "password_weak");
}
async function setPassword(u, password) {
    const { hash, salt } = await hashPasswordAsync(password);
    u.passHash = hash;
    u.salt = salt;
    u.sv = (u.sv || 0) + 1; // every other device has to sign in again
    u.rev = [];
    delete u.mustChange;
    delete u.tempUntil;
    await saveUser(u);
    await cmd("DEL", failKey(u.email));
}
// Change your own password (needs the current one). This device stays
// signed in with a fresh session; all others are signed out.
route("POST", "auth/password", async ({ req, user }) => {
    if (await limited("pwc:" + user.id, 10, 900))
        throw new HttpError(429, "rate_limited");
    const b = await readJson(req);
    const password = String(b.password || "");
    if (!(await checkPassword(String(b.current || ""), user))) {
        secLog("password_change_failed", req, { email: user.email });
        throw new HttpError(401, "bad_current");
    }
    checkNewPassword(password, user.email);
    await setPassword(user, password);
    secLog("password_changed", req, { email: user.email });
    return startSession(user);
}, "any");
// "Forgot password": e-mails a link that works once, for 30 minutes. The
// answer is the same whether or not the address has an account, so this
// can't be used to find out who is registered.
const RESET_SEC = 30 * 60;
route("POST", "auth/forgot", async ({ req }) => {
    const mail = !!mailProvider();
    const b = await readJson(req);
    const email = clean(b.email, 120).toLowerCase();
    if (await limited("fgi:" + clientIp(req), 30, 3600)) {
        secLog("reset_limit", req);
        throw new HttpError(429, "rate_limited");
    }
    if (!mail || !EMAIL_RE.test(email))
        return json({ ok: true, mail });
    // At most 3 links per address an hour: nobody can flood a delegate's inbox.
    if (await limited("fge:" + sha256(email).slice(0, 24), 3, 3600))
        return json({ ok: true, mail });
    const id = await cmd("GET", "de:" + email);
    const u = id ? await getUser(String(id)) : null;
    if (u && !u.demo && statusOf(u) !== "rejected") {
        const token = randomBytes(32).toString("base64url");
        await cmd("SET", "dpr:" + sha256(token), `${u.id}.${u.sv || 0}`, "EX", RESET_SEC);
        const appUrl = appAddress(req);
        secLog("reset_requested", req, { email: u.email });
        background(async () => {
            if ((await mailQuota(1)) < 1)
                return console.warn("[delegate mail] daily limit reached, reset e-mail skipped");
            await sendResetEmail(u, appUrl, token);
        });
    }
    return json({ ok: true, mail });
}, true);
route("POST", "auth/reset", async ({ req }) => {
    if (await limited("rst:" + clientIp(req), 30, 900))
        throw new HttpError(429, "rate_limited");
    const b = await readJson(req);
    const token = String(b.token || "");
    const password = String(b.password || "");
    if (!/^[\w-]{30,60}$/.test(token))
        throw new HttpError(400, "reset_invalid");
    const key = "dpr:" + sha256(token);
    const v = await cmd("GET", key);
    const [id, ver] = String(v || "").split(".");
    const u = v ? await getUser(id) : null;
    // The link is tied to the password it was made for: once the password
    // changes (by this link, the user or an organizer) it stops working.
    if (!u || String(u.sv || 0) !== ver) {
        secLog("reset_bad_token", req);
        throw new HttpError(400, "reset_invalid");
    }
    checkNewPassword(password, u.email);
    // Only one request may use the link, even if two arrive at once.
    if ((await cmd("DEL", key)) !== 1)
        throw new HttpError(400, "reset_invalid");
    await setPassword(u, password);
    secLog("reset_used", req, { email: u.email });
    return startSession(u);
}, true);
route("GET", "me", ({ user }) => json({ user: me(user) }), "any");
route("PATCH", "me", async ({ req, user }) => {
    const u = user;
    // Every new intro is translated for each reader; a script rewriting it
    // non-stop would burn the translator's quota and storage writes.
    if (await limited("me:" + u.id, 40, 600))
        throw new HttpError(429, "rate_limited");
    const b = await readJson(req, 200 * 1024);
    if (b.photo !== undefined) {
        // The app sends a small square JPEG (resized on the phone) as a data URL.
        if (b.photo === "") {
            await cmd("DEL", "dph:" + u.id);
            u.photoV = 0;
        }
        else {
            const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.photo));
            const buf = m ? Buffer.from(m[1], "base64") : null;
            // The phone sends 320x320 at ~30-60 KB; 120 KB leaves room and keeps 1000 photos well inside the database plan.
            if (!buf || buf.length > 120 * 1024 || buf[0] !== 0xff || buf[1] !== 0xd8)
                throw new HttpError(400, "bad_photo");
            await cmd("SET", "dph:" + u.id, m[1]);
            u.photoV = Date.now();
        }
    }
    if (b.name !== undefined) {
        const name = clean(b.name, 60);
        if (name.length < 2)
            throw new HttpError(400, "name_required");
        u.name = name;
    }
    if (b.entity !== undefined)
        u.entity = clean(b.entity, 60);
    if (b.phone !== undefined || typeof b.sharePhone === "boolean")
        u.card = phoneCard(u, b);
    if (isLang(b.lang))
        u.lang = b.lang;
    if (b.emoji !== undefined)
        u.emoji = EMOJIS.includes(String(b.emoji)) ? String(b.emoji) : "";
    if (b.bio !== undefined) {
        u.bio = clean(b.bio, 160);
        u.bioLang = u.lang;
    }
    if (b.meet !== undefined)
        u.meet = Boolean(b.meet);
    if (b.look !== undefined)
        u.look = cleanLook(b.look);
    if (b.position !== undefined)
        u.position = POSITIONS.includes(b.position) ? b.position : "";
    if (b.title !== undefined && u.role === "admin")
        u.title = clean(b.title, 40);
    await saveUser(u);
    return json({ user: me(u) });
}, "any");
// The programme in one language is the same for everyone, so it is built
// once per instance and shared for 30 s. After a change the app asks again
// with ?v=<change time> and gets a copy made after it.
const SHARED_MS = 30000;
const agendaShared = async (lang, url) => cachedSince("agenda:" + lang, SHARED_MS, await freshAfter(url), () => agendaFor(lang));
route("GET", "agenda", async ({ user, url }) => {
    const [agenda, plan] = await Promise.all([agendaShared(user.lang, url), cmd("SMEMBERS", "dplan:" + user.id)]);
    return json({ agenda, plan });
});
// ------------------------------------------------------------ personal programme
// Each delegate's starred sessions: dplan:<uid> (their sessions), and per
// session dplanby:<sid> (who starred it), so a reminder reads one set
// instead of every account. dplanners lists everyone with a programme:
// they get reminders only for their own sessions, others by position.
const PLAN_MAX = 120;
route("POST", "plan", async ({ req, user }) => {
    const b = await readJson(req);
    const id = String(b.id || "");
    const a = await loadAgenda();
    if (!a.days.some((d) => d.sessions.some((s) => s.id === id)))
        throw new HttpError(404, "not_found");
    if (b.on === true) {
        if ((await cmd("SCARD", "dplan:" + user.id)) >= PLAN_MAX)
            throw new HttpError(400, "too_many");
        await pipe(["SADD", "dplan:" + user.id, id], ["SADD", "dplanby:" + id, user.id], ["SADD", "dplanners", user.id]);
    }
    else {
        const [, , left] = await pipe(["SREM", "dplan:" + user.id, id], ["SREM", "dplanby:" + id, user.id], ["SCARD", "dplan:" + user.id]);
        if (!left)
            await cmd("SREM", "dplanners", user.id);
    }
    return json({ plan: await cmd("SMEMBERS", "dplan:" + user.id) });
});
// Who hears about a session: people who starred it, and people without a
// programme whose position it is for.
async function planAudience(sid) {
    const [by, planners] = await pipe(["SMEMBERS", "dplanby:" + sid], ["SMEMBERS", "dplanners"]);
    const bySet = new Set(by || []), plannerSet = new Set(planners || []);
    return (s, u) => bySet.has(u.id) || (!plannerSet.has(u.id) && forPosition(s, u.position));
}
route("PATCH", "agenda/sessions/([\\w-]+)", async ({ req, user, m }) => {
    if (user.role !== "admin")
        throw new HttpError(403, "forbidden");
    const b = await readJson(req);
    const a = await loadAgenda();
    const day = a.days.find((d) => d.sessions.some((x) => x.id === m[1]));
    const s = day?.sessions.find((x) => x.id === m[1]);
    if (!s)
        throw new HttpError(404, "not_found");
    const before = { status: s.status || "scheduled", start: s.start, location: s.location };
    if (b.status !== undefined) {
        if (!["scheduled", "delayed", "moved", "cancelled"].includes(String(b.status)))
            throw new HttpError(400, "bad_status");
        s.status = String(b.status);
    }
    for (const k of ["start", "end"]) {
        if (b[k] !== undefined) {
            if (!TIME_RE.test(String(b[k])))
                throw new HttpError(400, "bad_time");
            s[k] = String(b[k]);
        }
    }
    if (b.location !== undefined)
        s.location = clean(b.location, 120);
    if (Array.isArray(b.audience))
        s.audience = POSITIONS.filter((p) => b.audience.includes(p));
    if (b.note !== undefined) {
        s.note = clean(b.note, 280);
        s.noteLang = user.lang;
    }
    s.updatedAt = Date.now();
    await cmd("SET", "dagenda", JSON.stringify(a));
    forget(...LANGS.map((l) => "agenda:" + l));
    await pushEvent({ at: s.updatedAt, type: "agenda", sessionId: s.id });
    // Tell the people in this session when its status, time or room changed,
    // unless it is already over.
    const status = s.status || "scheduled";
    const changed = status !== before.status || s.start !== before.start || s.location !== before.location;
    if (changed && sessionStart(day, s) + 3600000 > Date.now()) {
        const subject = pushSubject(req);
        background(async () => {
          const wants = await planAudience(s.id);
          await notify("changes", subject, async (u) => {
            if (!wants(s, u))
                return null;
            const parts = [];
            if (status !== before.status)
                parts.push(pt(u, status));
            if (s.start !== before.start)
                parts.push(pt(u, "newTime", { t: s.start }));
            if (s.location !== before.location)
                parts.push(pt(u, "newPlace", { l: await tr(s.location, "en", u) }));
            if (s.note)
                parts.push(await tr(s.note, s.noteLang || "en", u));
            return { title: `${pt(u, "changed")}: ${short(await tr(s.title, "en", u), 70)}`, body: short(parts.join(" · ")), url: "/agenda/" + s.id, tag: "c-" + s.id };
          });
        });
    }
    return json({ ok: true });
});
// Everyone visible to delegates, read at most every 20 s per instance:
// the directory, the team page and the world map all start from it.
const USERS_MEMO_MS = 20000;
const listedUsers = () => cached("listed", USERS_MEMO_MS, async () => (await allUsers()).filter(listed));
// Organizers are always active, so the shared list has them all: a burst of
// sign-ups or reports doesn't read every account to find whom to notify.
const organizerIds = async () => (await listedUsers()).filter((x) => x.role === "admin" && !x.demo).map((x) => x.id);
route("GET", "people", async ({ user }) => {
    const people = (await listedUsers())
        .filter((x) => x.id !== user.id)
        .map(publicUser)
        .sort((a, b) => a.name.localeCompare(b.name, user.lang));
    return json({ people });
});
route("GET", "conversations", async ({ user }) => {
    const u = user;
    const dms = (await cmd("SMEMBERS", "dconvs:" + u.id));
    const convs = [GENERAL, ...dms];
    const res = await pipe(["HGETALL", "dr:" + u.id], ...convs.flatMap((c) => [["LLEN", "dm:" + c], ["LRANGE", "dm:" + c, -1, -1]]));
    const reads = hashToObject(res[0]);
    // All chat partners in one storage read instead of one read per chat.
    const peerIds = dms.map((c) => c.split(":").slice(1).find((x) => x !== u.id) || u.id);
    const peers = new Map((await usersByIds(peerIds)).map((p) => [p.id, p]));
    const rows = await Promise.all(convs.map(async (c, i) => {
        const count = res[1 + i * 2];
        const last = parse(res[2 + i * 2][0]);
        const peer = c === GENERAL ? null : peers.get(peerIds[i - 1]) || null;
        if (c !== GENERAL && !peer)
            return null;
        return {
            id: c,
            peer: peer ? publicUser(peer) : null,
            last: last ? (await forReader(u, [last]))[0] : null,
            unread: Math.max(0, count - Number(reads[c] || 0)),
        };
    }));
    const list = rows.filter((r) => r !== null);
    list.sort((a, b) => (a.id === GENERAL ? -1 : b.id === GENERAL ? 1 : (b.last?.at || 0) - (a.last?.at || 0)));
    return json({ conversations: list });
});
route("POST", "conversations/dm", async ({ req, user }) => {
    const b = await readJson(req);
    const peer = typeof b.userId === "string" ? await getUser(b.userId) : null;
    if (!peer || peer.id === user.id || (!listed(peer) && user.role !== "admin"))
        throw new HttpError(404, "not_found");
    if (blockedBy(user).has(peer.id))
        throw new HttpError(403, "blocked");
    return json({ id: dmId(user.id, peer.id), peer: publicUser(peer) });
});
async function checkConv(u, conv) {
    if (!canSee(u, conv))
        throw new HttpError(404, "not_found");
    const peer = await convPeer(u, conv);
    // One conversation per pair: "dm:<b>:<a>" would open a second thread
    // that skips the checks below.
    if (conv !== GENERAL && (!peer || conv !== dmId(u.id, peer.id)))
        throw new HttpError(404, "not_found");
    return peer;
}
route("GET", "conversations/([\\w:-]+)/messages", async ({ user, m }) => {
    const peer = await checkConv(user, m[1]);
    const raw = (await cmd("LRANGE", "dm:" + m[1], -60, -1));
    const blocked = blockedBy(user);
    const msgs = raw.map((r) => parse(r)).filter((x) => !!x && !blocked.has(x.from));
    return json({ messages: await forReader(user, msgs), peer: peer ? publicUser(peer) : null, blocked: !peer ? false : (user.blocked || []).includes(peer.id) ? "you" : (user.blockedBy || []).includes(peer.id) ? "them" : false });
});
route("POST", "conversations/([\\w:-]+)/messages", async ({ req, user, m }) => {
    const u = user;
    const conv = m[1];
    const peer = await checkConv(u, conv);
    // No new messages to waiting, suspended or removed accounts (organizers may).
    if (peer && peer.id !== u.id && !listed(peer) && u.role !== "admin")
        throw new HttpError(404, "not_found");
    if (peer && blockedBy(u).has(peer.id))
        throw new HttpError(403, "blocked");
    if (await limited("msg:" + u.id, 30, 60))
        throw new HttpError(429, "rate_limited");
    const b = await readJson(req);
    const text = clean(b.text, MAX_MESSAGE);
    if (!text)
        throw new HttpError(400, "empty");
    const msg = { id: newId(), conv, from: u.id, fromName: u.name, text, lang: u.lang, at: Date.now() };
    const res = await pipe(["RPUSH", "dm:" + conv, JSON.stringify(msg)], ...(conv !== GENERAL && peer ? [["SADD", "dconvs:" + u.id, conv], ["SADD", "dconvs:" + peer.id, conv]] : []));
    await cmd("HSET", "dr:" + u.id, conv, res[0]);
    await pushEvent({ at: msg.at, type: "message", conv, msg });
    if (conv !== GENERAL && peer && !peer.demo) {
        // Only when the other person isn't looking at the app right now.
        const subject = pushSubject(req);
        background(async () => {
            const seen = Number(await cmd("ZSCORE", "dpres", peer.id)) || 0;
            if (Date.now() - seen < 20000)
                return;
            await notify("messages", subject, async (p) => ({ title: u.name, body: short(await tr(text, u.lang, p)), url: "/messages/" + encodeURIComponent(conv), tag: "m-" + conv }), [peer.id]);
        });
    }
    return json({ message: (await forReader(u, [msg]))[0] }, 201);
});
route("POST", "conversations/([\\w:-]+)/read", async ({ user, m }) => {
    await checkConv(user, m[1]);
    const n = (await cmd("LLEN", "dm:" + m[1]));
    await cmd("HSET", "dr:" + user.id, m[1], n);
    return json({ ok: true });
});
// Polled by the app every few seconds. When nothing changed it costs no
// storage call of its own: the account comes from this instance's copy,
// "anything new?" from the shared pulse and "I'm here" is batched.
route("GET", "sync", async ({ req, url, user }) => {
    const u = user;
    remindersSoon(pushSubject(req));
    maybeMonitor(req);
    maybeFlushDigest(req);
    const lite = await liteNow();
    const since = Number(url.searchParams.get("since")) || 0;
    // Presence for the plenary hall rides along with the poll. The "last
    // event" time comes from the pulse (shared for 2 s per instance).
    markPresent(u.id);
    const lastAt = (await pulse()).devat;
    if (!since || lastAt <= since)
        return json({ now: Math.max(lastAt, since || Date.now()), lite, messages: [], agenda: false, matches: [], announce: false, request: false });
    // The newest events only change together with "devat", so one read of
    // the list per new event time serves every phone on this instance.
    const events = (await cached("dev:" + lastAt, 10000, () => cmd("LRANGE", "dev", 0, 99)))
        .map((r) => parse(r))
        .filter((e) => !!e && e.at > since)
        .reverse();
    const blocked = await blockedBy(u);
    const msgs = events.filter((e) => e.type === "message" && e.msg && canSee(u, e.msg.conv) && !blocked.has(e.msg.from)).map((e) => e.msg);
    const agenda = events.some((e) => e.type === "agenda" && (!e.lang || e.lang === u.lang));
    const agendaChange = events.some((e) => e.type === "agenda" && e.sessionId);
    const matches = events.filter((e) => e.type === "match" && e.users?.includes(u.id)).map((e) => e.users.find((x) => x !== u.id));
    const matchUsers = (await Promise.all(matches.map(getUser))).filter(Boolean).map(publicUser);
    const announce = events.some((e) => e.type === "announce" && annFor(e, u));
    const approvals = events.filter((e) => e.type === "approvals").reduce((a, e) => Math.max(a, e.at || 1), 0) || false;
    const quest = events.some((e) => e.type === "quest");
    // Organizers hear about new requests; the sender hears about replies.
    const request = events.some((e) => e.type === "request" && (e.to === u.id || (e.to === "admins" && u.role === "admin")));
    const signup = u.role === "admin" && events.some((e) => e.type === "signup" && e.pending);
    const users = u.role === "admin" && events.some((e) => e.type === "signup" || e.type === "users");
    const removed = events.filter((e) => e.type === "msgdel" && canSee(u, e.conv)).map((e) => ({ conv: e.conv, id: e.id }));
    const report = u.role === "admin" && events.some((e) => e.type === "report");
    const transfer = events.some((e) => e.type === "transfer" && (!e.admins || u.role === "admin"));
    return json({ now: lastAt, lite, messages: await forReader(u, msgs), agenda, agendaChange, matches: matchUsers, announce, request, approvals, quest, signup, users, removed, report, transfer });
});
// ------------------------------------------------------------ meet (swipe to get to know people)
async function usersByIds(ids) {
    if (!ids.length)
        return [];
    const raw = await cmd("MGET", ...ids.map((x) => "du:" + x));
    return raw.map((r) => parse(r)).filter(Boolean);
}
async function withBio(reader, users) {
    const bios = await peekMany(users.map((x) => ({ text: x.bio || "", from: x.bioLang || x.lang })), reader.lang);
    return Promise.all(users.map(async (x, i) => {
        const out = { ...publicUser(x), bio: x.bio || "", bioTranslated: false };
        const from = x.bioLang || x.lang;
        if (!x.bio || from === reader.lang)
            return out;
        const tr = bios[i] != null ? { text: bios[i], translated: bios[i] !== x.bio } : (await liteNow()) ? { text: x.bio, translated: false } : await translate(x.bio, from, reader.lang);
        return { ...out, bio: tr.text, bioOriginal: x.bio, bioTranslated: tr.translated };
    }));
}
// New people come first. Once those run out, the ones you passed on (X)
// come round again, longest-passed first, so a "no" is never final. Anyone
// passed in the last couple of minutes waits, so a card doesn't bounce
// straight back. Liked and matched people never return.
const PASS_REST_MS = 2 * 60000;
route("GET", "meet/deck", async ({ user }) => {
    const u = user;
    const now = Date.now();
    const [all, swiped, liked, matched, recent, passLog] = await pipe(["SMEMBERS", "dusers"], ["SMEMBERS", "dsw:" + u.id], ["SMEMBERS", "dlk:" + u.id], ["SMEMBERS", "dmatch:" + u.id], ["ZRANGEBYSCORE", "dpass:" + u.id, now - PASS_REST_MS, "+inf"], ["ZRANGEBYSCORE", "dpass:" + u.id, "-inf", "+inf"]);
    const blocked = blockedBy(u);
    const seen = new Set([...swiped, ...blocked]);
    const shuffle = (ids) => {
        for (let i = ids.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [ids[i], ids[j]] = [ids[j], ids[i]];
        }
        return ids;
    };
    const ids = shuffle(all.filter((x) => x !== u.id && !seen.has(x)));
    let users = (await usersByIds(ids.slice(0, 40))).filter((x) => x.meet !== false && listed(x)).slice(0, 15);
    if (users.length < 15) {
        const keep = new Set([...liked, ...matched, ...blocked, ...recent, u.id]);
        // Older passes (no time kept) first, then by when they were passed.
        const order = new Map(passLog.map((x, i) => [x, i + 1]));
        const again = shuffle(swiped.filter((x) => !keep.has(x))).sort((a, b) => (order.get(a) || 0) - (order.get(b) || 0));
        const more = (await usersByIds(again.slice(0, 40))).filter((x) => x.meet !== false && listed(x)).slice(0, 15 - users.length);
        users = users.concat(more.map((x) => ({ ...x, again: true })));
    }
    const out = await withBio(u, users);
    return json({ deck: out.map((x, i) => (users[i].again ? { ...x, again: true } : x)) });
});
route("GET", "meet/matches", async ({ user }) => {
    const ids = await cmd("SMEMBERS", "dmatch:" + user.id);
    const hidden = blockedBy(user);
    const users = (await usersByIds(ids)).filter((x) => listed(x) && !hidden.has(x.id)).map(publicUser);
    return json({ matches: users.map((p) => ({ ...p, conv: dmId(user.id, p.id) })) });
});
route("POST", "meet/swipe", async ({ req, user }) => {
    const u = user;
    const b = await readJson(req);
    const target = typeof b.userId === "string" ? await getUser(b.userId) : null;
    if (!target || target.id === u.id || !listed(target) || blockedBy(u).has(target.id))
        throw new HttpError(404, "not_found");
    if (await limited("swipe:" + u.id, 120, 60))
        throw new HttpError(429, "rate_limited");
    const like = Boolean(b.like);
    const pass = "dpass:" + u.id;
    const res = await pipe(["SADD", "dsw:" + u.id, target.id], ...(like ? [["SADD", "dlk:" + u.id, target.id], ["SISMEMBER", "dlk:" + target.id, u.id], ["ZREM", pass, target.id]] : [["ZADD", pass, Date.now(), target.id], ["EXPIRE", pass, 30 * 86400]]));
    const match = like && (res[2] === 1 || isDemo(target.id));
    if (match) {
        await pipe(["SADD", "dmatch:" + u.id, target.id], ["SADD", "dmatch:" + target.id, u.id]);
        await pushEvent({ at: Date.now(), type: "match", users: [u.id, target.id] });
        if (!target.demo) {
            const subject = pushSubject(req);
            background(() => notify("messages", subject, (p) => ({ title: pt(p, "match"), body: pt(p, "matchBody", { n: u.name }), url: "/messages/" + encodeURIComponent(dmId(u.id, target.id)), tag: "match" }), [target.id]));
        }
    }
    return json({ match, peer: match ? publicUser(target) : null, conv: match ? dmId(u.id, target.id) : null });
});
// The hall avatar's outfit. Every field is a choice from a fixed list (the
// app draws them), so nothing free-form is stored or shown to others.
const LOOK = { top: ["tee", "stripes", "shirt", "polo", "turtleneck", "sweater", "hoodie", "denim", "bomber", "leather", "blazer", "suit", "tuxedo", "vest", "coat", "dress", "gown", "mermaid", "sequin", "kaftan", "cepken", "jersey"], color: 22, pants: 10, acc: ["none", "cap", "bucket", "beanie", "beret", "fez", "glasses", "aviator", "specs", "headphones", "headband", "hijab", "flowers", "tulip", "tiara"], skin: 10, hair: ["short", "flow", "curtain", "quiff", "slick", "pixie", "buzz", "curly", "coily", "afro", "afropuff", "curlybob", "curlylong", "ringlets", "locs", "bob", "long", "wavy", "bun", "manbun", "ponytail", "braids", "none"], hc: 12, bottom: ["trousers", "jeans", "cargo", "wide", "shorts", "skirt", "maxi", "salvar"], shoes: 7, extra: ["none", "lanyard", "tie", "bowtie", "scarf", "necklace", "earrings", "watch", "nazar", "bag", "backpack", "camera", "pearls", "clutch", "rose"], beard: ["none", "stubble", "short", "full", "long", "mustache", "goatee"], face: ["smile", "grin", "calm", "wink"], build: ["regular", "slim", "broad"], eye: 6 };
function cleanLook(v) {
    if (!v || typeof v !== "object")
        return null;
    const pick = (k) => (Array.isArray(LOOK[k]) ? (LOOK[k].includes(v[k]) ? v[k] : LOOK[k][0]) : Number.isInteger(v[k]) && v[k] >= 0 && v[k] < LOOK[k] ? v[k] : 0);
    return Object.fromEntries(Object.keys(LOOK).map((k) => [k, pick(k)]));
}
// ------------------------------------------------------------ plenary hall (who is in the app right now)
const ONLINE_MS = 30000;
let presenceTrimmed = 0;
// "I'm here" from every poll, collected per instance and written as one
// ZADD every few seconds (one storage command for the whole crowd on this
// instance instead of one per phone per poll).
const PRESENCE_FLUSH_MS = 4000;
const presBuf = new Map();
let presFlushAt = 0;
function markPresent(id) {
    presBuf.set(id, Date.now());
    if (Date.now() - presFlushAt < PRESENCE_FLUSH_MS && presBuf.size < 2000)
        return;
    presFlushAt = Date.now();
    const entries = [...presBuf];
    presBuf.clear();
    const trim = presFlushAt - presenceTrimmed > 60000;
    if (trim)
        presenceTrimmed = presFlushAt;
    background(() => pipe(["ZADD", "dpres", ...entries.flatMap(([uid, at]) => [at, uid])], ...(trim ? [["ZREMRANGEBYSCORE", "dpres", "-inf", presFlushAt - 10 * 60000]] : [])));
}
// Who is in the hall, shared by everyone on the same instance for 8 s.
// The hall has 600 seats, so the 600 most recent are drawn; the total comes
// from ZCOUNT. Each person is sent with only what a seat needs.
const HALL_SEATS = 600;
const hallUser = (u) => ({ id: u.id, name: u.name, entity: u.entity || "", lang: u.lang, photo: u.photoV ? `/api/photo/${u.id}?v=${u.photoV}` : "", ...(u.look ? { look: u.look } : {}) });
const hall = () => cached("hall", 8000, async () => {
    const now = Date.now();
    const [newest, total] = await pipe(["ZREVRANGEBYSCORE", "dpres", "+inf", now - ONLINE_MS, "LIMIT", 0, HALL_SEATS], ["ZCOUNT", "dpres", now - ONLINE_MS, "+inf"]);
    const ids = newest.slice().reverse();
    for (const d of DEMO)
        if (demoOn() && !ids.includes(d.id))
            ids.unshift(d.id);
    const [users, roster] = await Promise.all([usersByIds(ids), cached("team", SHARED_MS, loadTeam)]);
    const team = await hallTeam(roster);
    // CC Delight sit in their own front row, not among the delegates.
    const onTeam = new Set(team.map((m) => m.uid).filter(Boolean));
    const people = users.filter((x) => listed(x) && !onTeam.has(x.id)).map(hallUser);
    return { people, team, total: Number(total) || 0 };
});
// The organizing committee for the reserved front row: name, role and, when
// they have an app account, its photo and outfit (never an e-mail or phone).
async function hallTeam(roster) {
    const users = await listedUsers();
    const byEmail = new Map(users.filter((x) => x.email).map((x) => [x.email.toLowerCase(), x]));
    const byName = new Map(users.map((x) => [nameKey(x.name), x]));
    return roster.slice(0, TEAM_ROW_MAX).map((m) => {
        const acc = (m.email && byEmail.get(m.email.toLowerCase())) || byName.get(nameKey(m.name)) || null;
        return { id: "cc-" + m.id, uid: acc ? acc.id : "", name: m.name, role: m.role || "", photo: m.photo || (acc?.photoV ? `/api/photo/${acc.id}?v=${acc.photoV}` : ""), ...(acc?.look ? { look: acc.look } : {}) };
    });
}
const TEAM_ROW_MAX = 20;
// ?n=6 for the home tile, which only shows a few faces and the count.
route("GET", "plenary", async ({ user, url }) => {
    markPresent(user.id);
    const h = await hall();
    let people = h.people;
    let count = h.total;
    const onTeam = h.team.some((m) => m.uid === user.id);
    if (!onTeam && !people.some((p) => p.id === user.id)) {
        people = [...people.slice(-(HALL_SEATS - 1)), hallUser(user)];
        count += 1;
    }
    count = Math.max(people.length, count);
    const n = Math.min(HALL_SEATS, Math.max(1, Number(url.searchParams.get("n")) || HALL_SEATS));
    if (n < people.length)
        people = people.slice(-n);
    return json({ people, count, ...(n === HALL_SEATS ? { team: h.team } : {}) });
});
// ------------------------------------------------------------ plenary live: hall chat, walking, the big screen
// While the hall is on screen the app asks /plenary/live every few seconds.
// Everything it needs (latest chat lines, who is walking where, what the
// screen shows) is one storage round trip per instance every 2 s, however
// many phones ask; positions are batched like presence.
const PCHAT = "dpc";
const PCHAT_DEL = "dpcdel";
const PCHAT_KEEP = 200;
const PCHAT_MAX = 200;
const PPOS = "dpos";
const PSCREEN = "dpscr";
const PSCREEN_IMG = "dpimg";
const POS_FLUSH_MS = 1500;
const POS_STALE_MS = 3 * 60000;
const posBuf = new Map();
let posFlushAt = 0;
let posTrimmed = 0;
function flushMoves(force = false) {
    if (!posBuf.size || (!force && Date.now() - posFlushAt < POS_FLUSH_MS && posBuf.size < 1000))
        return;
    posFlushAt = Date.now();
    const entries = [...posBuf];
    posBuf.clear();
    forget("plive");
    background(() => cmd("HSET", PPOS, ...entries.flat()));
}
const plive = () => cached("plive", 2000, async () => {
    const [raw, del, pos, screen] = await pipe(["LRANGE", PCHAT, -60, -1], ["LRANGE", PCHAT_DEL, 0, 49], ["HGETALL", PPOS], ["GET", PSCREEN]);
    const now = Date.now();
    const moves = [];
    const stale = [];
    const flat = Array.isArray(pos) ? pos : Object.entries(pos || {}).flat();
    for (let i = 0; i + 1 < flat.length; i += 2) {
        const [a, b, c] = String(flat[i + 1]).split(",");
        const t = Number(a === "s" ? b : c) || 0;
        if (now - t > POS_STALE_MS) {
            stale.push(flat[i]);
            continue;
        }
        moves.push(a === "s" ? { id: flat[i], sit: true, t } : { id: flat[i], x: Number(a), z: Number(b), t });
    }
    if (stale.length && now - posTrimmed > 60000) {
        posTrimmed = now;
        background(() => cmd("HDEL", PPOS, ...stale.slice(0, 500)));
    }
    return { msgs: raw.map((r) => parse(r)).filter(Boolean), del: del || [], moves, screen: parse(screen) || null };
});
const screenOut = (sc) => (sc && sc.kind !== "default" ? { kind: sc.kind, v: sc.v, caption: sc.caption || "", ...(sc.kind === "video" ? { url: sc.url } : { url: `/api/plenary/screen.jpg?v=${sc.v}` }) } : { kind: "default", v: sc?.v || 0, caption: sc?.caption || "" });
route("GET", "plenary/live", async ({ user, url }) => {
    markPresent(user.id);
    flushMoves();
    const since = Number(url.searchParams.get("since")) || 0;
    const [live, settings] = await Promise.all([plive(), settingsNow().catch(() => SETTINGS_DEFAULT)]);
    const blocked = blockedBy(user);
    const msgs = live.msgs.filter((x) => x.at > since && !blocked.has(x.from));
    const moves = live.moves.filter((x) => x.t > since - 3000);
    return json({ now: Date.now(), msgs: since ? msgs : msgs.slice(-40), del: live.del, moves, screen: screenOut(live.screen), chat: settings.plenaryChat !== false, lite: settings.lite === true });
});
// Walk to a point on the hall floor, or {sit:true} to go back to your seat.
const POS_RE = /^-?\d{1,2}(\.\d{1,2})?$/;
route("POST", "plenary/move", async ({ req, user }) => {
    if (flooding("pm:" + user.id, 90))
        throw new HttpError(429, "rate_limited");
    const b = await readJson(req, 512);
    const t = Date.now();
    if (b.sit === true)
        posBuf.set(user.id, `s,${t}`);
    else {
        const x = Math.round(Number(b.x) * 100) / 100, z = Math.round(Number(b.z) * 100) / 100;
        if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 30 || z < -5 || z > 30 || !POS_RE.test(String(x)) || !POS_RE.test(String(z)))
            throw new HttpError(400, "bad_position");
        posBuf.set(user.id, `${x},${z},${t}`);
    }
    flushMoves();
    return json({ ok: true, t });
});
route("POST", "plenary/chat", async ({ req, user }) => {
    const settings = await settingsNow().catch(() => SETTINGS_DEFAULT);
    if (settings.plenaryChat === false && user.role !== "admin")
        throw new HttpError(403, "chat_off");
    // Five lines per 20 s and 60 per hour: enough to talk, too slow to flood the hall.
    if (flooding("pc:" + user.id, 12) || (await limited("pchat:" + user.id, 5, 20)) || (await limited("pchath:" + user.id, 60, 3600)))
        throw new HttpError(429, "rate_limited");
    const b = await readJson(req, 4 * 1024);
    const text = clean(b.text, PCHAT_MAX).replace(/\s+/g, " ");
    if (!text)
        throw new HttpError(400, "empty");
    const msg = { id: newId(), from: user.id, name: user.name, text, lang: user.lang, at: Date.now(), ...(user.role === "admin" ? { org: true } : {}) };
    await pipe(["RPUSH", PCHAT, JSON.stringify(msg)], ["LTRIM", PCHAT, -PCHAT_KEEP, -1], ["EXPIRE", PCHAT, 3 * 86400]);
    forget("plive");
    countStat("pchat");
    return json({ message: msg }, 201);
});
// Organizers take a line down; every phone drops it on its next look.
route("POST", "plenary/chat/([\\w-]+)/delete", async ({ user, m }) => {
    needAdmin(user);
    const raw = await cmd("LRANGE", PCHAT, 0, -1);
    const hit = raw.find((r) => parse(r)?.id === m[1]);
    if (hit)
        await pipe(["LREM", PCHAT, 1, hit], ["LPUSH", PCHAT_DEL, m[1]], ["LTRIM", PCHAT_DEL, 0, 49], ["EXPIRE", PCHAT_DEL, 3 * 86400]);
    forget("plive");
    return json({ ok: true });
});
// The big screen behind the stage: the EUROXPRO'27 slide, a photo the
// organizers upload (resized on the phone, kept in storage) or a video link
// (an .mp4/.webm file on https; the phones play it muted on the screen).
const VIDEO_RE = /^https:\/\/[^\s"'<>]{4,400}\.(mp4|webm|m4v)(\?[^\s"'<>]{0,300})?$/i;
route("POST", "plenary/screen", async ({ req, user }) => {
    needAdmin(user);
    if (await limited("pscr:" + user.id, 30, 600))
        throw new HttpError(429, "rate_limited");
    const b = await readJson(req, 900 * 1024);
    const caption = clean(b.caption, 80);
    const sc = { kind: "default", v: Date.now(), caption, by: user.id };
    if (b.kind === "image") {
        const mm = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image || ""));
        const buf = mm ? Buffer.from(mm[1], "base64") : null;
        if (!buf || buf.length > 600 * 1024 || buf[0] !== 0xff || buf[1] !== 0xd8)
            throw new HttpError(400, "bad_photo");
        await cmd("SET", PSCREEN_IMG, mm[1]);
        sc.kind = "image";
    }
    else if (b.kind === "video") {
        const u = clean(b.url, 720);
        if (!VIDEO_RE.test(u))
            throw new HttpError(400, "bad_video");
        sc.kind = "video";
        sc.url = u;
    }
    else
        await cmd("DEL", PSCREEN_IMG);
    await cmd("SET", PSCREEN, JSON.stringify(sc));
    forget("plive");
    return json({ screen: screenOut(sc) });
});
route("GET", "plenary/screen.jpg", async () => {
    const b64 = await cmd("GET", PSCREEN_IMG);
    if (!b64)
        throw new HttpError(404, "not_found");
    return new Response(Buffer.from(b64, "base64"), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
});
// ------------------------------------------------------------ directory and congress team
async function allUsers() {
    const ids = await cmd("SMEMBERS", "dusers");
    return usersByIds(ids);
}
// A phone number is only ever on one person's own profile, never in the
// /people list, and only when they chose to share it (organizers always see
// it). Opening more than 150 profiles an hour stops showing numbers, so an
// account can't walk the directory and copy everyone's phone.
async function phoneFor(viewer, p) {
    const phone = p.card?.phone || "";
    if (!phone || p.id === viewer.id || blockedBy(viewer).has(p.id) || (p.card?.sharePhone !== true && viewer.role !== "admin"))
        return {};
    if (viewer.role !== "admin" && (await limited("pph:" + viewer.id, 150, 3600)))
        return { phoneLimited: true };
    return { phone };
}
route("GET", "people/([\\w-]+)", async ({ user, m }) => {
    const p = await getUser(m[1]);
    if (!p || (!listed(p) && user.role !== "admin" && p.id !== user.id))
        throw new HttpError(404, "not_found");
    const [out] = await withBio(user, [p]);
    return json({ person: { ...out, ...(await phoneFor(user, p)), blocked: (user.blocked || []).includes(p.id), canBlock: p.role !== "admin" && !p.demo } });
});
// ------------------------------------------------------------ block and report
// Blocking hides the person's messages, keeps them out of each other's Meet
// cards and stops private messages both ways. Organizers can't be blocked
// (delegates must be able to reach the team), but they can be reported.
const blockedBy = (u) => new Set([...(u.blocked || []), ...(u.blockedBy || [])]);
route("POST", "people/([\\w-]+)/block", async ({ req, user, m }) => {
    const b = await readJson(req);
    const target = await getUser(m[1]);
    if (!target || target.id === user.id)
        throw new HttpError(404, "not_found");
    if (target.role === "admin" || target.demo)
        throw new HttpError(403, "cant_block");
    if (await limited("blk:" + user.id, 60, 3600))
        throw new HttpError(429, "rate_limited");
    const on = b.block !== false;
    if (on && (user.blocked || []).length >= 500)
        throw new HttpError(400, "too_many");
    const op = on ? "SADD" : "SREM";
    await pipe([op, "dblk:" + user.id, target.id], [op, "dblkby:" + target.id, user.id], usersChanged(user.id, target.id));
    return json({ blocked: on });
});
const REPORT_REASONS = ["harassment", "spam", "fake", "inappropriate", "other"];
route("POST", "people/([\\w-]+)/report", async ({ req, user, m }) => {
    const target = await getUser(m[1]);
    if (!target || target.id === user.id)
        throw new HttpError(404, "not_found");
    if (await limited("rep:" + user.id, 10, 3600))
        throw new HttpError(429, "rate_limited");
    const b = await readJson(req);
    const reason = REPORT_REASONS.includes(b.reason) ? b.reason : "other";
    // A copy of the reported message, so organizers see it even if it is deleted later.
    let msg = null;
    if (typeof b.msgId === "string" && typeof b.conv === "string" && (b.conv === "plenary" || canSee(user, b.conv))) {
        const raw = await cmd("LRANGE", b.conv === "plenary" ? PCHAT : "dm:" + b.conv, -300, -1);
        const hit = raw.map((r) => parse(r)).find((x) => x?.id === b.msgId && x.from === target.id);
        if (hit)
            msg = { id: hit.id, conv: hit.conv, text: hit.text, at: hit.at };
    }
    const rep = { id: newId(), at: Date.now(), by: user.id, byName: user.name, target: target.id, targetName: target.name, reason, text: clean(b.text, 500), msg, status: "open" };
    await pipe(["SET", "drep:" + rep.id, JSON.stringify(rep)], ["LPUSH", "dreps", rep.id], ["LTRIM", "dreps", 0, 499]);
    await pushEvent({ at: Date.now(), type: "report" });
    const subject = pushSubject(req);
    background(async () => {
        const admins = await organizerIds();
        await notify("messages", subject, (p) => ({ title: pt(p, "report"), body: pt(p, "reportBody", { n: target.name }), url: "/admin/reports", tag: "report" }), admins);
    });
    return json({ ok: true }, 201);
});
route("GET", "photo/([\\w-]+)", async ({ user, m }) => {
    // Suspended, rejected and waiting accounts are hidden everywhere else, so their photo is too.
    const owner = m[1] === user.id ? user : await getUser(m[1]);
    if (!owner || (!listed(owner) && user.role !== "admin" && owner.id !== user.id))
        throw new HttpError(404, "not_found");
    const b64 = await cmd("GET", "dph:" + m[1]);
    if (!b64)
        throw new HttpError(404, "not_found");
    // The URL carries a version, so the image can be cached for good.
    return new Response(Buffer.from(b64, "base64"), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
});
// ------------------------------------------------------------ CC Team (the organizing committee)
// The list starts as the website's team page (lib/team-seed.js) and
// organizers edit it in the app. A member is linked to an app account with
// the same e-mail or name, so delegates can message them from the card.
// Bump TEAM_SEED_VERSION when team-seed.js gets new roles or contacts: the
// next read copies them once into the list organizers already saved, keeping
// their photos, LinkedIn links and any members they added.
const TEAM_SEED_VERSION = 2;
const TEAM_SEED_FIELDS = ["role", "dept", "email", "telegram", "instagram"];
async function loadTeam() {
    const [stored, ver] = await Promise.all([cmd("GET", "dteam"), cmd("GET", "dteamv")]);
    const team = parse(stored);
    if (!team)
        return JSON.parse(JSON.stringify(teamSeed));
    if (Number(ver) >= TEAM_SEED_VERSION)
        return team;
    const used = new Set();
    const merged = teamSeed.map((s) => {
        const m = team.find((x) => !used.has(x) && (x.id === s.id || nameKey(x.name) === nameKey(s.name)));
        if (!m)
            return JSON.parse(JSON.stringify(s));
        used.add(m);
        const out = { ...m };
        for (const k of TEAM_SEED_FIELDS)
            if (s[k])
                out[k] = s[k];
        return out;
    });
    const result = [...merged, ...team.filter((x) => !used.has(x))];
    await cmd("SET", "dteam", JSON.stringify(result));
    await cmd("SET", "dteamv", String(TEAM_SEED_VERSION));
    return result;
}
const nameKey = (s) => String(s || "").toLocaleLowerCase("tr").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
const LINKEDIN_RE = /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/[\w\-./%]{1,150}$/i;
const INSTA_RE = /^@?[A-Za-z0-9._]{1,30}$/;
const TELEGRAM_RE = /^@?[A-Za-z0-9_]{5,32}$/;
route("GET", "team", async ({ user }) => {
    const [roster, users] = await Promise.all([cached("team", SHARED_MS, loadTeam), listedUsers()]);
    const organizers = users.filter((x) => x.role === "admin" && !x.demo);
    const byEmail = new Map(users.filter((x) => x.email).map((x) => [x.email.toLowerCase(), x]));
    const byName = new Map(users.map((x) => [nameKey(x.name), x]));
    const linked = new Set();
    const team = roster.map((m) => {
        const acc = (m.email && byEmail.get(m.email.toLowerCase())) || byName.get(nameKey(m.name)) || null;
        if (acc)
            linked.add(acc.id);
        return { ...m, uid: acc ? acc.id : "", photo: m.photo || (acc ? publicUser(acc).photo : "") };
    });
    const others = organizers.filter((x) => !linked.has(x.id)).map(publicUser).sort((a, b) => a.name.localeCompare(b.name, user.lang));
    return json({ team, organizers: others, canEdit: user.role === "admin" });
});
route("POST", "team", async ({ req, user }) => {
    needAdmin(user);
    const b = await readJson(req, 64 * 1024);
    if (!Array.isArray(b.team) || b.team.length > 80)
        throw new HttpError(400, "bad_data");
    const seen = new Set();
    const team = b.team.map((x) => {
        const name = clean(x?.name, 60);
        if (name.length < 2)
            return null;
        let id = /^[a-z0-9-]{1,60}$/.test(String(x.id || "")) ? String(x.id) : newId().toLowerCase().replace(/[^a-z0-9]/g, "x");
        while (seen.has(id))
            id += "-2";
        seen.add(id);
        const m = { id, name, role: clean(x.role, 40), dept: clean(x.dept, 40) };
        const email = clean(x.email, 120).toLowerCase();
        if (email && EMAIL_RE.test(email))
            m.email = email;
        const tg = clean(x.telegram, 40).replace(/^https:\/\/(t|telegram)\.me\//i, "").replace(/\/$/, "");
        if (tg && TELEGRAM_RE.test(tg))
            m.telegram = "@" + tg.replace(/^@/, "");
        const li = clean(x.linkedin, 200);
        if (li && LINKEDIN_RE.test(li))
            m.linkedin = li;
        const ig = clean(x.instagram, 31);
        if (ig && INSTA_RE.test(ig))
            m.instagram = "@" + ig.replace(/^@/, "");
        // Only the bundled photos (public/team/); anyone with an app account shows their own photo.
        if (typeof x.photo === "string" && /^\/team\/[a-z0-9-]+\.(webp|jpg|png)$/.test(x.photo))
            m.photo = x.photo;
        return m;
    }).filter(Boolean);
    await cmd("SET", "dteam", JSON.stringify(team));
    forget("team");
    // A saved list is the organizers' own: the seed must not overwrite it later.
    await cmd("SET", "dteamv", String(TEAM_SEED_VERSION));
    return json({ team });
});
// ------------------------------------------------------------ announcements (organizers post, everyone reads, translated)
const DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
async function loadAnnouncements() {
    return (await cmd("LRANGE", "dann", 0, 99)).map((r) => parse(r)).filter(Boolean);
}
async function translatedFields(reader, items, keys) {
    const flat = [];
    for (const it of items)
        for (const k of keys)
            flat.push({ it, k, text: it[k] || "", from: it.lang || "en" });
    const hits = await peekMany(flat.map((f) => ({ text: f.text, from: f.from })), reader.lang);
    await Promise.all(flat.map(async (f, i) => {
        if (!f.text || f.from === reader.lang)
            return;
        const tr = hits[i] != null ? { text: hits[i], translated: hits[i] !== f.text } : await translate(f.text, f.from, reader.lang);
        if (tr.translated) {
            f.it[f.k + "Original"] = f.text;
            f.it[f.k] = tr.text;
        }
    }));
    return items;
}
// Organizers can address an announcement to some countries only. A
// delegate's country comes from their committee ("AIESEC in Poland").
const countryCode = (u) => countryOf(u.entity)?.code || u.country || "";
const annFor = (a, u) => !a.countries?.length || u.role === "admin" || a.countries.includes(countryCode(u));
// Every announcement in one language, shared per instance for 30 s (or
// until the app asks with ?v= after a new one). Who sees which is still
// decided per person, after the shared copy.
route("GET", "announcements", async ({ user, url }) => {
    const all = await cachedSince("ann:" + user.lang, SHARED_MS, await freshAfter(url), async () => translatedFields(user, await loadAnnouncements(), ["title", "body"]));
    return json({ announcements: all.filter((a) => annFor(a, user)) });
});
route("POST", "announcements", async ({ req, user }) => {
    if (user.role !== "admin")
        throw new HttpError(403, "forbidden");
    const b = await readJson(req);
    const title = clean(b.title, 120);
    if (!title)
        throw new HttpError(400, "title_required");
    const deadline = DATETIME_RE.test(String(b.deadline || "")) ? String(b.deadline) : "";
    const countries = Array.isArray(b.countries) ? [...new Set(b.countries.map((c) => String(c).toUpperCase()))].filter((c) => ALL_CODES.includes(c)).slice(0, 60) : [];
    const a = { id: newId(), title, body: clean(b.body, 1000), deadline, lang: user.lang, by: user.name, at: Date.now(), ...(countries.length ? { countries } : {}) };
    await pipe(["LPUSH", "dann", JSON.stringify(a)], ["LTRIM", "dann", 0, 99]);
    forget(...LANGS.map((l) => "ann:" + l));
    await pushEvent({ at: a.at, type: "announce", ...(countries.length ? { countries } : {}) });
    const subject = pushSubject(req);
    background(() => notify("announce", subject, async (u) => (annFor(a, u) ? { title: `${pt(u, "ann")}: ${short(await tr(a.title, a.lang, u), 80)}`, body: short(await tr(a.body, a.lang, u)), url: "/info", tag: "a-" + a.id } : null)));
    // How many delegates it reaches (everyone who can see it, organizers aside).
    const reach = (await listedUsers()).filter((u) => !u.demo && u.role !== "admin" && annFor(a, u)).length;
    return json({ announcement: a, reach }, 201);
});
route("POST", "announcements/([\\w-]+)/delete", async ({ user, m }) => {
    if (user.role !== "admin")
        throw new HttpError(403, "forbidden");
    const list = await loadAnnouncements();
    const keep = list.filter((a) => a.id !== m[1]);
    await pipe(["DEL", "dann"], ...(keep.length ? [["RPUSH", "dann", ...keep.map((a) => JSON.stringify(a))]] : []));
    forget(...LANGS.map((l) => "ann:" + l));
    await pushEvent({ at: Date.now(), type: "announce" });
    return json({ ok: true });
});
// ------------------------------------------------------------ QR business card
// Each delegate has a card code (dctok:<token> -> id). Someone who scans it
// saves them to their contacts (hash dcon:<uid>, contact id -> {at, note}).
// The card's extra fields (phone, Instagram, LinkedIn, e-mail) are optional
// and only shown to people who saved the card; they are read live, so a
// field removed later disappears for everyone. A new code stops the old QR.
const CONTACTS_MAX = 500;
const PHONE_RE = /^\+?[0-9 ()-]{5,24}$/;
const cardOf = (u) => ({ phone: u.card?.phone || "", sharePhone: u.card?.sharePhone === true, instagram: u.card?.instagram || "", linkedin: u.card?.linkedin || "", showEmail: u.card?.showEmail === true });
function phoneIn(raw) {
    const v = clean(raw, 24);
    if (v && !PHONE_RE.test(v))
        throw new HttpError(400, "bad_phone");
    return v;
}
// The one phone number (also on the QR card). sharePhone is the delegate's
// own choice to show it to every approved delegate, off unless they tick it.
function phoneCard(u, b) {
    const card = { ...(u.card || {}) };
    if (b.phone !== undefined)
        card.phone = phoneIn(b.phone);
    if (typeof b.sharePhone === "boolean")
        card.sharePhone = b.sharePhone;
    return card;
}
const instaHandle = (v) => {
    const m = String(v || "").trim().match(/^(?:https?:\/\/(?:www\.)?instagram\.com\/)?@?([A-Za-z0-9._]{1,30})\/?$/);
    return m ? m[1] : null;
};
const linkedinHandle = (v) => {
    const m = String(v || "").trim().match(/^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?(?:linkedin\.com\/in\/)?([A-Za-z0-9\-_%]{3,100})\/?$/);
    return m ? m[1] : null;
};
async function cardToken(u) {
    if (u.cardTok)
        return u.cardTok;
    const tok = randomBytes(9).toString("base64url");
    await cmd("SET", "dctok:" + tok, u.id);
    u.cardTok = tok;
    await saveUser(u);
    return tok;
}
route("GET", "card", async ({ user }) => json({ token: await cardToken(user), card: cardOf(user) }));
route("POST", "card", async ({ req, user }) => {
    const b = await readJson(req);
    const card = { ...cardOf(user), ...phoneCard(user, b) };
    if (b.instagram !== undefined) {
        const v = String(b.instagram || "").trim();
        const hdl = v ? instaHandle(v) : "";
        if (hdl === null)
            throw new HttpError(400, "bad_instagram");
        card.instagram = hdl;
    }
    if (b.linkedin !== undefined) {
        const v = String(b.linkedin || "").trim();
        const hdl = v ? linkedinHandle(v) : "";
        if (hdl === null)
            throw new HttpError(400, "bad_linkedin");
        card.linkedin = hdl;
    }
    if (typeof b.showEmail === "boolean")
        card.showEmail = b.showEmail;
    user.card = card;
    await saveUser(user);
    return json({ card });
});
route("POST", "card/rotate", async ({ user }) => {
    if (await limited("crot:" + user.id, 10, 3600))
        throw new HttpError(429, "rate_limited");
    const old = user.cardTok;
    const tok = randomBytes(9).toString("base64url");
    await pipe(["SET", "dctok:" + tok, user.id], ...(old ? [["DEL", "dctok:" + old]] : []));
    user.cardTok = tok;
    await saveUser(user);
    return json({ token: tok });
});
// What a contact sees: the public profile plus the card fields.
const contactView = (u, rec, blocked) => ({
    ...publicUser(u),
    savedAt: rec.at || 0,
    note: rec.note || "",
    ...(blocked ? { blocked: true } : { ...cardOf(u), email: u.card?.showEmail ? u.email : "" }),
});
route("POST", "contacts/scan", async ({ req, user }) => {
    if (await limited("scan:" + user.id, 60, 3600))
        throw new HttpError(429, "rate_limited");
    const b = await readJson(req);
    const tok = String(b.token || "");
    const id = /^[\w-]{8,24}$/.test(tok) ? await cmd("GET", "dctok:" + tok) : null;
    const owner = id ? await getUser(id) : null;
    if (!owner || !listed(owner) || owner.demo)
        throw new HttpError(404, "card_invalid");
    if (owner.id === user.id)
        throw new HttpError(400, "self");
    const blocked = await blockedBy(user);
    if (blocked.has(owner.id))
        throw new HttpError(404, "card_invalid");
    const prev = parse(await cmd("HGET", "dcon:" + user.id, owner.id));
    if (!prev && (await cmd("HLEN", "dcon:" + user.id)) >= CONTACTS_MAX)
        throw new HttpError(400, "too_many");
    const rec = prev || { at: Date.now(), note: "" };
    if (!prev)
        await cmd("HSET", "dcon:" + user.id, owner.id, JSON.stringify(rec));
    return json({ contact: contactView(owner, rec, false), fresh: !prev });
});
route("GET", "contacts", async ({ user }) => {
    const map = hashToObject(await cmd("HGETALL", "dcon:" + user.id));
    const ids = Object.keys(map);
    if (!ids.length)
        return json({ contacts: [] });
    const blocked = await blockedBy(user);
    const users = await usersByIds(ids);
    const contacts = users
        .filter((u) => listed(u))
        .map((u) => contactView(u, parse(map[u.id]) || {}, blocked.has(u.id)))
        .sort((a, b) => b.savedAt - a.savedAt);
    return json({ contacts });
});
route("POST", "contacts/([\\w-]+)/note", async ({ req, user, m }) => {
    const rec = parse(await cmd("HGET", "dcon:" + user.id, m[1]));
    if (!rec)
        throw new HttpError(404, "not_found");
    const b = await readJson(req);
    rec.note = clean(b.note, 300);
    await cmd("HSET", "dcon:" + user.id, m[1], JSON.stringify(rec));
    return json({ ok: true, note: rec.note });
});
route("POST", "contacts/([\\w-]+)/delete", async ({ user, m }) => {
    await cmd("HDEL", "dcon:" + user.id, m[1]);
    return json({ ok: true });
});
// ------------------------------------------------------------ own items (requests, reservations)
// Each delegate's own request and reservation ids sit in a set, so opening
// those pages reads a few records instead of everyone's (up to 1000 each).
// The "-" member marks a set as built; older data is indexed on first use.
async function ownIds(uid, setKey, listKey, prefix, maxScan) {
    const ids = await cmd("SMEMBERS", setKey + uid);
    if (ids.length)
        return ids.filter((x) => x !== "-");
    const all = await cmd("LRANGE", listKey, 0, maxScan - 1);
    const recs = all.length ? (await cmd("MGET", ...all.map((x) => prefix + x))).map((r) => parse(r)) : [];
    const mine = all.filter((x, i) => recs[i]?.uid === uid);
    await cmd("SADD", setKey + uid, "-", ...mine);
    return mine;
}
async function recordsByIds(prefix, ids) {
    return ids.length ? (await cmd("MGET", ...ids.map((x) => prefix + x))).map((r) => parse(r)).filter(Boolean) : [];
}
// ------------------------------------------------------------ requests and complaints (delegate -> organizers)
const REQ_KINDS = ["request", "complaint", "lost"];
route("GET", "requests", async ({ user }) => {
    const ids = user.role === "admin" ? await cmd("LRANGE", "dqids", 0, 499) : await ownIds(user.id, "dqu:", "dqids", "dq:", 500);
    const mine = (await recordsByIds("dq:", ids)).filter((q) => user.role === "admin" || q.uid === user.id).sort((a, b) => b.at - a.at);
    // Each reader sees text in their language: the request for organizers, the reply for the sender.
    await translatedFields(user, mine.filter((q) => q.uid !== user.id), ["text"]);
    const replies = mine.filter((q) => q.reply).map((q) => ({ q, reply: q.reply, lang: q.replyLang || q.lang }));
    await translatedFields(user, replies, ["reply"]);
    for (const r of replies)
        if (r.replyOriginal)
            Object.assign(r.q, { reply: r.reply, replyOriginal: r.replyOriginal });
    return json({ requests: mine });
});
route("POST", "requests", async ({ req, user }) => {
    if (await limited("req:" + user.id, 10, 3600))
        throw new HttpError(429, "rate_limited");
    const b = await readJson(req);
    const text = clean(b.text, 1000);
    if (text.length < 3)
        throw new HttpError(400, "text_required");
    const q = { id: newId(), uid: user.id, name: user.name, entity: user.entity || "", kind: REQ_KINDS.includes(b.kind) ? b.kind : "request", text, lang: user.lang, at: Date.now(), status: "open", reply: "" };
    await ownIds(user.id, "dqu:", "dqids", "dq:", 500); // build the index before adding to it
    await pipe(["SET", "dq:" + q.id, JSON.stringify(q)], ["LPUSH", "dqids", q.id], ["LTRIM", "dqids", 0, 499], ["SADD", "dqu:" + user.id, q.id]);
    await pushEvent({ at: q.at, type: "request", to: "admins" });
    return json({ request: q }, 201);
});
route("POST", "requests/([\\w-]+)", async ({ req, user, m }) => {
    if (user.role !== "admin")
        throw new HttpError(403, "forbidden");
    const q = parse(await cmd("GET", "dq:" + m[1]));
    if (!q)
        throw new HttpError(404, "not_found");
    const b = await readJson(req);
    if (["open", "done"].includes(b.status))
        q.status = b.status;
    if (b.reply !== undefined) {
        q.reply = clean(b.reply, 1000);
        q.replyLang = user.lang;
        q.replyBy = user.name;
    }
    q.updatedAt = Date.now();
    await cmd("SET", "dq:" + q.id, JSON.stringify(q));
    await pushEvent({ at: q.updatedAt, type: "request", to: q.uid });
    if (b.reply !== undefined && q.reply) {
        const subject = pushSubject(req);
        background(() => notify("messages", subject, async (p) => ({ title: pt(p, "reply"), body: short(await tr(q.reply, q.replyLang, p)), url: "/requests", tag: "q-" + q.id }), [q.uid]));
    }
    return json({ request: q });
});
// ------------------------------------------------------------ explorer quest (QR stations, points, rewards)
// Each station has a secret code printed as a QR (/q/<code>). Organizers see
// the codes and print them from the app.
const QUEST_SEED = {
    stations: [
        ["Welcome Desk", 25], ["Plenary Hall", 50], ["Global Village", 75], ["Turkish Culture Corner", 75],
        ["Partner Expo", 50], ["Merch Corner", 25], ["Sunset Terrace", 50], ["Workshop Rooms", 25],
        ["Photo Wall", 25], ["Exchange Hub", 50], ["Gala Night", 75], ["Closing Hall", 50],
    ].map(([name, pts], i) => ({ id: "st" + (i + 1), name, pts })),
    rewards: [
        ["Sticker pack", 100], ["Limited edition pin", 150], ["Coffee voucher", 200],
        ["Conference bracelet", 250], ["Culture night keepsake", 350], ["EUROXPRO tote bag", 500],
    ].map(([name, cost], i) => ({ id: "rw" + (i + 1), name, cost })),
};
async function loadQuest() {
    let q = parse(await cmd("GET", "dquest"));
    if (!q) {
        q = JSON.parse(JSON.stringify(QUEST_SEED));
        for (const s of q.stations)
            s.code = randomBytes(5).toString("base64url").replace(/[-_]/g, "x").slice(0, 6).toUpperCase();
        await cmd("SET", "dquest", JSON.stringify(q), "NX");
        q = parse(await cmd("GET", "dquest")) || q;
    }
    return q;
}
const questOf = async (uid) => parse(await cmd("GET", "dqst:" + uid)) || { done: [], points: 0, spent: 0, claims: [] };
// The leaderboard reads every player, so it is shared per instance for 10 s.
const questBoard = () => cached("qboard", 10000, buildQuestBoard);
async function buildQuestBoard() {
    const ids = await cmd("SMEMBERS", "dqplayers");
    if (!ids.length)
        return [];
    const [states, users] = await Promise.all([cmd("MGET", ...ids.map((x) => "dqst:" + x)), usersByIds(ids)]);
    const byId = new Map(users.map((u) => [u.id, u]));
    return ids
        .map((id, i) => ({ u: byId.get(id), q: parse(states[i]) }))
        .filter((x) => listed(x.u) && x.q?.points)
        .sort((a, b) => b.q.points - a.q.points || a.q.lastAt - b.q.lastAt)
        .map((x) => ({ ...publicUser(x.u), points: x.q.points, stations: x.q.done.length }));
}
route("GET", "quest", async ({ user }) => {
    // The stations and rewards are set once, so the list is shared for 5 min.
    const [q, mine, board] = await Promise.all([cached("questdef", 300000, loadQuest), questOf(user.id), questBoard()]);
    const admin = user.role === "admin";
    return json({
        stations: q.stations.map((s) => ({ id: s.id, name: s.name, pts: s.pts, done: mine.done.includes(s.id), ...(admin ? { code: s.code } : {}) })),
        rewards: q.rewards.map((r) => ({ ...r, claimed: mine.claims.find((c) => c.rid === r.id)?.status || "" })),
        points: mine.points,
        balance: mine.points - mine.spent,
        rank: board.findIndex((b) => b.id === user.id) + 1,
        board: board.slice(0, 10),
    });
});
route("POST", "quest/checkin", async ({ req, user }) => {
    if (await limited("qchk:" + user.id, 20, 300))
        throw new HttpError(429, "rate_limited");
    const b = await readJson(req);
    const code = clean(b.code, 20).toUpperCase().replace(/[^A-Z0-9]/g, "");
    const q = await loadQuest();
    const st = q.stations.find((s) => s.code === code);
    if (!st)
        throw new HttpError(404, "bad_code");
    const { mine, fresh } = await withLock("qst:" + user.id, async () => {
        const mine = await questOf(user.id);
        const fresh = !mine.done.includes(st.id);
        if (fresh) {
            mine.done.push(st.id);
            mine.points += st.pts;
            mine.lastAt = Date.now();
            await pipe(["SET", "dqst:" + user.id, JSON.stringify(mine)], ["SADD", "dqplayers", user.id]);
        }
        return { mine, fresh };
    });
    if (fresh) {
        forget("qboard");
        await pushEvent({ at: Date.now(), type: "quest" });
    }
    return json({ station: { id: st.id, name: st.name, pts: st.pts }, fresh, points: mine.points, all: mine.done.length === q.stations.length });
});
route("POST", "quest/claim", async ({ req, user }) => {
    const b = await readJson(req);
    const q = await loadQuest();
    const r = q.rewards.find((x) => x.id === b.rewardId);
    if (!r)
        throw new HttpError(404, "not_found");
    return withLock("qst:" + user.id, async () => {
        const mine = await questOf(user.id);
        if (mine.claims.some((c) => c.rid === r.id))
            throw new HttpError(409, "already_claimed");
        if (mine.points - mine.spent < r.cost)
            throw new HttpError(400, "not_enough_points");
        mine.spent += r.cost;
        mine.claims.push({ rid: r.id, at: Date.now(), status: "pending" });
        await cmd("SET", "dqst:" + user.id, JSON.stringify(mine));
        return json({ ok: true, balance: mine.points - mine.spent });
    });
});
// Organizers: who claimed what, and mark it handed over.
route("GET", "quest/claims", async ({ user }) => {
    if (user.role !== "admin")
        throw new HttpError(403, "forbidden");
    const ids = await cmd("SMEMBERS", "dqplayers");
    const [q, states, users] = await Promise.all([loadQuest(), ids.length ? cmd("MGET", ...ids.map((x) => "dqst:" + x)) : [], usersByIds(ids)]);
    const byId = new Map(users.map((u) => [u.id, u]));
    const claims = [];
    ids.forEach((id, i) => {
        const st = parse(states[i]);
        for (const c of st?.claims || [])
            claims.push({ uid: id, name: byId.get(id)?.name || "?", entity: byId.get(id)?.entity || "", reward: q.rewards.find((r) => r.id === c.rid)?.name || c.rid, rid: c.rid, at: c.at, status: c.status });
    });
    return json({ claims: claims.sort((a, b) => b.at - a.at) });
});
route("POST", "quest/claims/([\\w-]+)/([\\w-]+)", async ({ user, m }) => {
    if (user.role !== "admin")
        throw new HttpError(403, "forbidden");
    return withLock("qst:" + m[1], async () => {
        const mine = await questOf(m[1]);
        const c = mine.claims.find((x) => x.rid === m[2]);
        if (!c)
            throw new HttpError(404, "not_found");
        c.status = c.status === "given" ? "pending" : "given";
        await cmd("SET", "dqst:" + m[1], JSON.stringify(mine));
        return json({ ok: true, status: c.status });
    });
});
// ------------------------------------------------------------ approvals league (LC/MC race, like AIESEC's "top performing LCs")
// Per LC and product: approvals (apd), realizations (re), completes (co).
// Starts with illustrative numbers ("demo": true) until organizers save real ones.
const PRODUCTS = ["GV", "GTa", "GTe"];
const METRICS = ["apd", "re", "co"];
const APPR_SEED = [
    ["Istanbul", "Türkiye", 190, 6], ["Ankara", "Türkiye", 170, 4], ["Antalya", "Türkiye", 150, 9], ["Izmir", "Türkiye", 160, -1], ["Kocaeli", "Türkiye", 150, 7],
    ["Warsaw", "Poland", 175, 3], ["Krakow", "Poland", 160, 7], ["Munich", "Germany", 200, 12], ["Berlin", "Germany", 165, 2],
    ["Milan", "Italy", 180, 5], ["Rome", "Italy", 170, 11], ["Madrid", "Spain", 175, -2], ["Seville", "Spain", 168, 10],
    ["Vienna", "Austria", 172, 4], ["Bucharest", "Romania", 185, 8], ["Porto", "Portugal", 150, 3], ["Lyon", "France", 150, 6],
    ["Athens", "Greece", 140, -3], ["Prague", "Czechia", 150, 5], ["Budapest", "Hungary", 155, 2], ["Antwerp", "Belgium", 176, 3],
].map(([city, mc, goal, week], i) => {
    // Stable pseudo-random split so the sample looks like real data.
    const r = (k) => ((Math.sin((i + 1) * 97.3 + k * 13.7) + 1) / 2);
    const gv = Math.round(goal * (0.45 + r(1) * 0.2)), gta = Math.round(goal * (0.15 + r(2) * 0.15)), gte = Math.round(goal * (0.05 + r(3) * 0.1));
    const p = {};
    [["GV", gv], ["GTa", gta], ["GTe", gte]].forEach(([k, apd], j) => {
        const re = Math.round(apd * (0.55 + r(4 + j) * 0.3));
        p[k] = { apd, re, co: Math.round(re * (0.3 + r(7 + j) * 0.4)) };
    });
    return { id: "lc" + (i + 1), name: "AIESEC in " + city, mc, goal, week, p };
});
const lcTotal = (x, m = "apd") => PRODUCTS.reduce((a, k) => a + (x.p?.[k]?.[m] || 0), 0);
// Older saves had one "approved" number per LC: count it as GV approvals.
function normalizeLc(x) {
    if (!x.p)
        x.p = { GV: { apd: x.approved || 0, re: 0, co: 0 } };
    for (const k of PRODUCTS)
        x.p[k] = { apd: 0, re: 0, co: 0, ...(x.p[k] || {}) };
    x.approved = lcTotal(x);
    return x;
}
async function loadApprovals() {
    const d = parse(await cmd("GET", "dappr")) || { demo: true, updatedAt: 0, lcs: JSON.parse(JSON.stringify(APPR_SEED)) };
    d.lcs.forEach(normalizeLc);
    return d;
}
// Same numbers for everyone, so the CDN answers it: a crowd on the league
// page (or a herd after an organizer saves) costs one function call per
// region every 20 s. The app adds ?v=<save time> after a save, which
// is a fresh cache key, so nobody is served the old numbers.
route("GET", "approvals", async () => json(await loadApprovals(), 200, {
    "cache-control": "public, max-age=0, must-revalidate",
    "vercel-cdn-cache-control": "public, s-maxage=20, stale-while-revalidate=60",
}), true);
route("POST", "approvals", async ({ req, user }) => {
    if (user.role !== "admin")
        throw new HttpError(403, "forbidden");
    const b = await readJson(req, 128 * 1024);
    if (!Array.isArray(b.lcs) || b.lcs.length > 300)
        throw new HttpError(400, "bad_data");
    const old = await loadApprovals();
    const num = (v) => Math.max(0, Math.min(100000, Math.round(Number(v) || 0)));
    const lcs = b.lcs
        .map((x) => {
            const prev = old.lcs.find((o) => o.id === x.id);
            const p = {};
            for (const k of PRODUCTS)
                p[k] = Object.fromEntries(METRICS.map((m) => [m, num(x.p?.[k]?.[m])]));
            const lc = normalizeLc({ id: /^[\w-]{1,20}$/.test(String(x.id || "")) ? String(x.id) : newId(), name: clean(x.name, 60), mc: clean(x.mc, 40), goal: num(x.goal), p });
            lc.week = prev ? (prev.week || 0) + lc.approved - prev.approved : 0;
            return lc;
        })
        .filter((x) => x.name);
    const data = { demo: false, updatedAt: Date.now(), lcs };
    await cmd("SET", "dappr", JSON.stringify(data));
    await pushEvent({ at: data.updatedAt, type: "approvals" });
    return json(data);
});
// New week: today's numbers become the base for the "this week" arrows.
route("POST", "approvals/new-week", async ({ user }) => {
    if (user.role !== "admin")
        throw new HttpError(403, "forbidden");
    const data = await loadApprovals();
    for (const x of data.lcs)
        x.week = 0;
    data.demo = false;
    data.updatedAt = Date.now();
    await cmd("SET", "dappr", JSON.stringify(data));
    await pushEvent({ at: data.updatedAt, type: "approvals" });
    return json(data);
});
// ------------------------------------------------------------ conference store (reserve now, pay and collect at the venue)
// The app store and the website /merch sell the same catalogue
// (lib/merch.js). Organizers switch items on/off and set prices here; the
// website reads the same list from /api/merch/catalog. Every order, from
// either side, is a reservation `dres:<id>`; each change e-mails the full
// list as an Excel file to MERCH_NOTIFY_EMAIL (euroxpro27@gmail.com).
async function loadStore() {
    return liveCatalogue(parse(await cmd("GET", "dmerch")));
}
async function loadReservations() {
    const ids = await cmd("LRANGE", "dresids", 0, 999);
    return ids.length ? (await cmd("MGET", ...ids.map((x) => "dres:" + x))).map((r) => parse(r)).filter(Boolean) : [];
}
// The full spreadsheet. App reservations made before 2026-12-06 carry no
// e-mail, so it comes from the account.
async function merchWorkbook() {
    const all = await loadReservations();
    const uids = [...new Set(all.filter((r) => r.source !== "web" && !r.email).map((r) => r.uid))];
    const people = {};
    for (let i = 0; i < uids.length; i += 200)
        for (const u of (await cmd("MGET", ...uids.slice(i, i + 200).map((x) => "du:" + x))).map((x) => parse(x)).filter(Boolean))
            people[u.id] = { name: u.name, email: u.email, entity: u.entity, country: u.country };
    return { all, file: xlsx(orderSheets(all, people)) };
}
function notifyMerch(req, change, r, extra = {}) {
    const to = merchRecipients();
    if (!to.length)
        return;
    const appUrl = appAddress(req);
    background(async () => {
        if (!(await mailQuota(1)))
            return console.warn("[delegate mail] daily limit reached: merch e-mail skipped");
        const { all, file } = await merchWorkbook();
        await sendMail({
            to,
            replyTo: r.email || "",
            ...changeMail({ change, r, all, appUrl, ...extra }),
            attachments: [{ filename: sheetFileName(), content: file, type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }],
        });
    });
}
route("GET", "store", async ({ user }) => {
    const admin = user.role === "admin";
    // Stock shown in the list is shared for 15 s; a reservation always checks the real stock.
    const [products, list] = await Promise.all([admin ? loadStore() : cached("store", 15000, loadStore), admin ? loadReservations() : ownIds(user.id, "dresu:", "dresids", "dres:", 1000).then((ids) => recordsByIds("dres:", ids))]);
    return json({ products, reservations: admin ? list : list.filter((r) => r.uid === user.id).sort((a, b) => b.at - a.at) });
});
route("POST", "store/reserve", async ({ req, user }) => {
    if (await limited("res:" + user.id, 10, 3600))
        throw new HttpError(429, "rate_limited");
    const b = await readJson(req);
    const products = await loadStore();
    const items = (Array.isArray(b.items) ? b.items : [])
        .slice(0, 20)
        .map((x) => {
            const p = products.find((pp) => pp.id === x.id && pp.on);
            const qty = Math.max(1, Math.min(10, Math.round(Number(x.qty) || 1)));
            const size = p?.sizes.length === 1 ? p.sizes[0] : x.size;
            const color = p?.colors.length ? String(x.color || "") : "";
            if (!p || (p.sizes.length && !p.sizes.includes(size)) || (p.colors.length && !p.colors.some((c) => c.name === color)))
                return null;
            return itemOf(p, p.sizes.length ? size : "", color, qty);
        })
        .filter(Boolean);
    if (!items.length)
        throw new HttpError(400, "empty");
    const r = { id: newId(), uid: user.id, source: "app", name: user.name, email: user.email || "", entity: user.entity || "", country: user.country || "", items, total: items.reduce((a, x) => a + x.qty * x.price, 0), at: Date.now(), status: "reserved" };
    await ownIds(user.id, "dresu:", "dresids", "dres:", 1000);
    await pipe(["SET", "dres:" + r.id, JSON.stringify(r)], ["LPUSH", "dresids", r.id], ["SADD", "dresu:" + user.id, r.id]);
    notifyMerch(req, "new", r);
    return json({ reservation: r }, 201);
});
route("POST", "store/reservations/([\\w-]+)", async ({ req, user, m }) => {
    const r = parse(await cmd("GET", "dres:" + m[1]));
    if (!r || (r.uid !== user.id && user.role !== "admin"))
        throw new HttpError(404, "not_found");
    const b = await readJson(req);
    let change, removed;
    // Take one item out of a reservation that is not collected yet; the last
    // item out cancels it.
    if (Number.isInteger(b.remove)) {
        if (r.status !== "reserved" || !r.items[b.remove])
            throw new HttpError(400, "bad_status");
        if (r.items.length === 1) {
            r.status = "cancelled";
            change = "cancelled";
        }
        else {
            [removed] = r.items.splice(b.remove, 1);
            r.total = r.items.reduce((a, x) => a + x.qty * x.price, 0);
            change = "removed";
        }
    }
    // Delegates and organizers can cancel; organizers mark collected.
    else if (b.status === "cancelled" && r.status === "reserved")
        (r.status = "cancelled"), (change = "cancelled");
    else if (user.role === "admin" && ["reserved", "collected"].includes(b.status) && b.status !== r.status) {
        change = b.status === "collected" ? "collected" : "reopened";
        r.status = b.status;
    }
    else if (user.role === "admin" && b.status === r.status)
        return json({ reservation: r });
    else
        throw new HttpError(400, "bad_status");
    r.updatedAt = Date.now();
    await cmd("SET", "dres:" + r.id, JSON.stringify(r));
    notifyMerch(req, change, r, { removed, by: r.uid === user.id ? "" : `${user.name} (organizatör)` });
    return json({ reservation: r });
});
route("POST", "store/products/([\\w-]+)", async ({ req, user, m }) => {
    if (user.role !== "admin")
        throw new HttpError(403, "forbidden");
    const b = await readJson(req);
    const products = await loadStore();
    const p = products.find((x) => x.id === m[1]);
    if (!p)
        throw new HttpError(404, "not_found");
    const over = parse(await cmd("GET", "dmerch")) || {};
    const o = (over[p.id] = { ...(over[p.id] || {}) });
    if (typeof b.on === "boolean")
        p.on = o.on = b.on;
    if (b.price !== undefined)
        p.price = o.price = Math.max(0, Math.min(500, Math.round(Number(b.price) || 0)));
    await cmd("SET", "dmerch", JSON.stringify(over));
    forget("store");
    forget("merchcat");
    return json({ product: p });
});
// Organizers: every pre-order (website + app) as one Excel file.
route("GET", "store/export", async ({ user }) => {
    if (user.role !== "admin")
        throw new HttpError(403, "forbidden");
    const { file } = await merchWorkbook();
    return new Response(file, {
        headers: {
            "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "content-disposition": `attachment; filename="${sheetFileName()}"`,
            "cache-control": "private, no-store",
        },
    });
});
// ------------------------------------------------------------ merch pre-orders from the public website
// Open (no account), posted cross-origin from the website only (see
// lib/merch.js and corsFor below). Kept as a store reservation with
// source "web", so organizers handle them in /store/admin with the rest.
const MERCH_PATH = "merch/order";
const MERCH_CATALOG = "merch/catalog";
// What the website shows: on sale or not and the price, as organizers set
// them in the app. Shared for 30 s per instance.
route("GET", MERCH_CATALOG, async () => {
    const list = isConfigured ? await cached("merchcat", 30000, loadStore) : liveCatalogue();
    return json({ products: list.map((p) => ({ id: p.id, on: p.on, price: p.price })) }, 200, { "cache-control": "public, max-age=30" });
}, true);
route("POST", MERCH_PATH, async ({ req }) => {
    if (!isConfigured)
        throw new HttpError(503, "storage_missing");
    const ip = clientIp(req);
    // A real person spends a few seconds on the form; the hidden field is
    // left empty by people and filled in by simple bots. Both get a quiet
    // "ok" so a bot learns nothing.
    const b = await readJson(req, 16 * 1024);
    if (String(b.website || "") !== "" || Number(b.elapsed) < 2500) {
        secLog("merch_bot", req, { why: b.website ? "honeypot" : "too_fast" });
        return json({ ok: true, id: "x" + newId() }, 201);
    }
    if (await limited("merch:" + ip, Number(process.env.RATE_MERCH_IP) || 20, 3600)) {
        secLog("merch_limit", req);
        throw new HttpError(429, "rate_limited");
    }
    const o = cleanOrder(b, await loadStore());
    if (await limited("merchm:" + sha256(o.email), 5, 86400))
        throw new HttpError(429, "rate_limited");
    const r = {
        id: newId(), uid: "web:" + sha256(o.email).slice(0, 16), source: "web", status: "reserved", at: Date.now(),
        name: o.name, email: o.email, entity: o.entity, country: o.country, note: o.note, items: o.items, total: o.total,
        consent: { v: MERCH_KVKK_VERSION, at: Date.now() },
    };
    await pipe(["SET", "dres:" + r.id, JSON.stringify(r)], ["LPUSH", "dresids", r.id]);
    countStat("merch_web");
    notifyMerch(req, "new", r);
    return json({ ok: true, id: r.id, total: r.total }, 201);
}, true);
// Which cross-origin headers a request gets: only the merch order path,
// only from the website's own origins.
function corsFor(req, path) {
    const origin = req.headers.get("origin");
    if ((path !== MERCH_PATH && path !== MERCH_CATALOG) || !origin || !merchOriginAllowed(origin))
        return null;
    return {
        "access-control-allow-origin": origin,
        "access-control-allow-methods": path === MERCH_CATALOG ? "GET, OPTIONS" : "POST, OPTIONS",
        "access-control-allow-headers": "content-type",
        "access-control-max-age": "86400",
        vary: "Origin",
    };
}
// ------------------------------------------------------------ where delegates come from (for the world map)
// `delegates` feeds the Global Connections map. `connections` counts pairs of
// delegates from different countries who matched in Meet or started a chat.
// Reads every delegate's matches and chats, so the answer is built at most
// once a minute per instance and shared by everyone who opens the map.
// Building the map reads every account and two sets per person, so the
// result is shared in Redis for 60 s: one instance builds it, the rest read
// one key. (The per-instance copy alone meant a cold instance rebuilt it.)
async function sharedWorld() {
    const raw = await cmd("GET", "dworldc");
    if (raw)
        return parse(raw) || worldMap();
    if ((await cmd("SET", "dworldlock", "1", "EX", 15, "NX")) !== "OK") {
        // Someone else is building it: use theirs if it lands soon.
        await new Promise((r) => setTimeout(r, 400));
        const again = parse(await cmd("GET", "dworldc"));
        if (again)
            return again;
    }
    const w = await worldMap();
    await pipe(["SET", "dworldc", JSON.stringify(w), "EX", 60], ["DEL", "dworldlock"]);
    return w;
}
route("GET", "world", async () => json(await cached("world", 30000, sharedWorld)));
async function worldMap() {
    const users = await listedUsers();
    const home = new Map(users.map((u) => [u.id, countryCode(u)]));
    const links = users.length ? await pipe(...users.flatMap((u) => [["SMEMBERS", "dmatch:" + u.id], ["SMEMBERS", "dconvs:" + u.id]])) : [];
    const pairs = new Set();
    users.forEach((u, i) => {
        const peers = [...(links[2 * i] || []), ...(links[2 * i + 1] || []).map((c) => String(c).slice(3).split(":").find((x) => x !== u.id))];
        for (const p of peers) {
            const a = home.get(u.id), b = home.get(p);
            if (a && b && a !== b)
                pairs.add([u.id, p].sort().join(":"));
        }
    });
    return { entities: users.map((u) => u.entity || "").filter(Boolean), delegates: users.map(publicUser), connections: pairs.size };
}
// ------------------------------------------------------------ personal congress recap (shareable story)
route("GET", "recap", async ({ user }) => {
    const u = user;
    const [matches, dms, quest, board] = await Promise.all([cmd("SMEMBERS", "dmatch:" + u.id), cmd("SMEMBERS", "dconvs:" + u.id), questOf(u.id), questBoard()]);
    const lens = dms.length ? await pipe(...dms.map((c) => ["LLEN", "dm:" + c])) : [];
    let top = null;
    dms.forEach((c, i) => {
        if (!top || lens[i] > top.n)
            top = { conv: c, n: Number(lens[i]) || 0 };
    });
    let topPeer = null;
    if (top?.n) {
        const peerId = top.conv.slice(3).split(":").find((x) => x !== u.id);
        const p = peerId && (await getUser(peerId));
        if (p)
            topPeer = { ...publicUser(p), messages: top.n };
    }
    const met = await usersByIds(matches);
    const countries = [...new Set(met.map((x) => x.entity).filter(Boolean))];
    return json({
        name: u.name,
        entity: u.entity || "",
        matches: matches.length,
        chats: dms.length,
        messages: lens.reduce((a, b) => a + (Number(b) || 0), 0),
        topPeer,
        entities: countries,
        points: quest.points,
        stations: quest.done.length,
        rank: board.findIndex((b) => b.id === u.id) + 1,
        players: board.length,
    });
});
// ------------------------------------------------------------ airport transfers (buses)
// Organizers set up the buses that pick delegates up at the airport (name,
// route, date and time, meeting point, plate, driver) and put delegates on
// them: one by one, or by pasting a list from a spreadsheet. Every delegate
// sees their own bus and who else rides it, plus the other buses, so friends
// can find each other. Flight numbers are only seen by the delegate
// themselves and organizers. All buses live in one record (dbus): a few
// dozen buses with a few thousand seats is small, and one record means a
// move from one bus to another can never leave someone on two.
const BUS_STATUSES = ["scheduled", "boarding", "departed", "arrived", "cancelled"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const FLIGHT_RE = /^[A-Z0-9]{2,3} ?\d{1,4}[A-Z]?$/;
const BUS_MAX = 80;
async function loadBuses() {
    return parse(await cmd("GET", "dbus")) || { buses: [] };
}
const busesNow = () => cached("bus", 3000, loadBuses);
// Organizers editing at the same moment wait their turn for a moment
// instead of getting an error (the record holds every bus).
async function editBuses(fn) {
    for (let i = 0; ; i++) {
        try {
            return await withLock("bus", async () => {
                const data = await loadBuses();
                const out = await fn(data);
                data.at = Date.now();
                await cmd("SET", "dbus", JSON.stringify(data));
                forget("bus", ...LANGS.map((l) => "busview:" + l));
                return out;
            });
        }
        catch (e) {
            if (e.status !== 409 || i >= 8)
                throw e;
            await new Promise((r) => setTimeout(r, 120 + Math.random() * 200));
        }
    }
}
const flightOf = (u) => (u.flight?.no || u.flight?.at ? { no: u.flight.no || "", at: u.flight.at || "" } : null);
function cleanFlight(no, at) {
    const n = clean(no, 12).toUpperCase().replace(/\s+/g, " ");
    if (n && !FLIGHT_RE.test(n))
        throw new HttpError(400, "bad_flight");
    const a = String(at || "").trim();
    if (a && !DATETIME_RE.test(a))
        throw new HttpError(400, "bad_time");
    return n || a ? { no: n, at: a } : null;
}
function busFields(b, src) {
    const name = clean(src.name ?? b.name, 40);
    if (!name)
        throw new HttpError(400, "name_required");
    const date = String(src.date ?? b.date ?? "");
    const time = String(src.time ?? b.time ?? "");
    if (date && !DATE_RE.test(date))
        throw new HttpError(400, "bad_time");
    if (time && !TIME_RE.test(time))
        throw new HttpError(400, "bad_time");
    const phone = clean(src.phone ?? b.phone, 24);
    if (phone && !PHONE_RE.test(phone))
        throw new HttpError(400, "bad_phone");
    Object.assign(b, {
        name, date, time, phone,
        from: clean(src.from ?? b.from, 80),
        to: clean(src.to ?? b.to, 80),
        meet: clean(src.meet ?? b.meet, 160),
        plate: clean(src.plate ?? b.plate, 16).toUpperCase(),
        driver: clean(src.driver ?? b.driver, 60),
        note: clean(src.note ?? b.note, 300),
        cap: Math.max(0, Math.min(99, Math.round(Number(src.cap ?? b.cap) || 0))),
    });
    if (BUS_STATUSES.includes(src.status))
        b.status = src.status;
    b.status ||= "scheduled";
    b.uids ||= [];
    b.boarded ||= [];
    return b;
}
const busStart = (b) => (b.date && b.time ? Date.parse(`${b.date}T${b.time}:00+03:00`) : Infinity);
const sortBuses = (list) => list.sort((a, b) => busStart(a) - busStart(b) || a.name.localeCompare(b.name, "en", { numeric: true }));
// Push to everyone on a bus (and only them) when it changes in a way they need to know.
const BUS_PUSH_KEYS = ["time", "date", "meet", "status", "plate"];
function busPush(req, b, kind, uids = b.uids) {
    if (!uids.length)
        return;
    const subject = pushSubject(req);
    background(() => notify("transfer", subject, async (u) => ({
        title: `${pt(u, "bus")}: ${b.name}`,
        body: kind === "assigned"
            ? [pt(u, "busAssigned"), [b.date && fmtBusDay(b.date, u.lang), b.time].filter(Boolean).join(" "), short(b.meet || b.from || "", 60)].filter(Boolean).join(" · ")
            : b.status === "cancelled" ? pt(u, "cancelled") : [pt(u, "bus_" + b.status), b.time, short(b.meet || "", 60)].filter(Boolean).join(" · "),
        url: "/transfer",
        tag: "bus-" + b.id,
    }), uids));
}
const fmtBusDay = (d, lang) => new Date(d + "T12:00:00Z").toLocaleDateString(lang === "tr" ? "tr-TR" : lang === "pl" ? "pl-PL" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
// admins: only organizers' screens need it (boarding ticks), so a queue of
// people getting on a bus doesn't make every open phone reload the list.
async function busEvent(admins = false) {
    await pushEvent({ at: Date.now(), type: "transfer", ...(admins ? { admins: true } : {}) });
}
function busView(buses, people, lang, admin) {
    const byId = new Map(people.map((p) => [p.id, p]));
    return sortBuses(buses.map((b) => {
        const passengers = b.uids.map((id) => byId.get(id)).filter(Boolean)
            .map((p) => ({ ...publicUser(p), boarded: b.boarded.includes(p.id), ...(admin ? { email: p.email, flight: flightOf(p), status: statusOf(p) } : {}) }))
            .sort((x, y) => x.name.localeCompare(y.name, lang));
        const { uids: _u, boarded: _b, phone, driver, ...rest } = b;
        // The driver's number is for the people on that bus (and organizers).
        return { ...rest, ...(admin ? { phone, driver } : {}), count: b.uids.length, boardedCount: b.boarded.filter((id) => b.uids.includes(id)).length, passengers };
    }));
}
// What delegates see is the same for everyone with the same language, so a
// crowd opening the screen at once shares one build per instance for 3 s.
const delegateBusView = (lang) => cached("busview:" + lang, 3000, async () => {
    const [{ buses, at }, people] = await Promise.all([busesNow(), listedUsers()]);
    const list = busView(buses, people, lang, false);
    await translatedFields({ lang }, list.filter((b) => b.note), ["note"]);
    return { list, at, crew: new Map(buses.map((b) => [b.id, { phone: b.phone, driver: b.driver, uids: new Set(b.uids) }])) };
});
route("GET", "transfers", async ({ user }) => {
    if (user.role !== "admin") {
        const { list, at, crew } = await delegateBusView(user.lang);
        const mine = list.find((b) => crew.get(b.id)?.uids.has(user.id));
        const { phone, driver } = mine ? crew.get(mine.id) : {};
        const buses = mine ? list.map((b) => (b === mine ? { ...b, phone, driver } : b)) : list;
        return json({ buses, mine: mine?.id || null, flight: flightOf(user), at: at || 0 });
    }
    const [{ buses, at }, people] = await Promise.all([busesNow(), allUsers().then((l) => l.filter((u) => !(u.demo && !demoOn())))]);
    const out = busView(buses, people, user.lang, true);
    await translatedFields(user, out.filter((b) => b.note), ["note"]);
    const seated = new Set(buses.flatMap((b) => b.uids));
    const unassigned = people.filter((p) => !seated.has(p.id) && isActive(p) && !p.demo && p.role !== "admin")
        .map((p) => ({ ...publicUser(p), email: p.email, flight: flightOf(p) }))
        .sort((x, y) => (x.flight?.at || "9").localeCompare(y.flight?.at || "9") || x.name.localeCompare(y.name, user.lang));
    return json({ buses: out, mine: buses.find((b) => b.uids.includes(user.id))?.id || null, flight: flightOf(user), at: at || 0, unassigned });
});
// A delegate's own flight, so organizers can put them on the right bus.
route("POST", "transfers/flight", async ({ req, user }) => {
    const b = await readJson(req);
    const flight = cleanFlight(b.no, b.at);
    const u = await getUser(user.id);
    if (flight)
        u.flight = flight;
    else
        delete u.flight;
    await saveUser(u);
    return json({ flight: flightOf(u) });
});
route("POST", "transfers/buses", async ({ req, user }) => {
    needAdmin(user);
    const src = await readJson(req);
    let before = null;
    const bus = await editBuses((d) => {
        let b = src.id ? d.buses.find((x) => x.id === src.id) : null;
        if (src.id && !b)
            throw new HttpError(404, "not_found");
        if (!b) {
            if (d.buses.length >= BUS_MAX)
                throw new HttpError(400, "too_many");
            b = { id: newId(), createdAt: Date.now() };
            d.buses.push(b);
        }
        else
            before = { ...b };
        if (src.note !== undefined)
            b.lang = user.lang;
        return busFields(b, src);
    });
    await busEvent();
    if (before && BUS_PUSH_KEYS.some((k) => before[k] !== bus[k]))
        busPush(req, bus, "changed");
    return json({ bus }, before ? 200 : 201);
});
route("POST", "transfers/buses/([\\w-]+)/delete", async ({ user, m }) => {
    needAdmin(user);
    await editBuses((d) => {
        const n = d.buses.length;
        d.buses = d.buses.filter((b) => b.id !== m[1]);
        if (d.buses.length === n)
            throw new HttpError(404, "not_found");
    });
    await busEvent();
    return json({ ok: true });
});
// Put people on a bus (or take them off with bus ""). Moving someone takes
// them off any other bus in the same write.
route("POST", "transfers/assign", async ({ req, user }) => {
    needAdmin(user);
    const b = await readJson(req);
    const uids = (Array.isArray(b.uids) ? b.uids : [b.uid]).map((x) => String(x || "")).filter((x) => /^[\w-]{1,40}$/.test(x)).slice(0, 500);
    if (!uids.length)
        throw new HttpError(400, "bad_request");
    const known = new Set((await usersByIds(uids)).map((u) => u.id));
    const ids = uids.filter((x) => known.has(x));
    const target = String(b.bus || "");
    const { bus, fresh } = await editBuses((d) => moveTo(d, ids, target));
    await busEvent();
    if (bus && fresh.length)
        busPush(req, bus, "assigned", fresh);
    return json({ ok: true, moved: fresh.length });
});
function moveTo(d, ids, target) {
    const bus = target ? d.buses.find((x) => x.id === target) : null;
    if (target && !bus)
        throw new HttpError(404, "not_found");
    const fresh = ids.filter((id) => !bus?.uids.includes(id));
    for (const x of d.buses)
        if (x !== bus) {
            x.uids = x.uids.filter((id) => !ids.includes(id));
            x.boarded = x.boarded.filter((id) => !ids.includes(id));
        }
    if (bus)
        bus.uids.push(...fresh);
    return { bus, fresh };
}
// Organizers tick people off as they get on the bus.
route("POST", "transfers/board", async ({ req, user }) => {
    needAdmin(user);
    const b = await readJson(req);
    const uid = String(b.uid || "");
    const on = b.on === true;
    const bus = await editBuses((d) => {
        const x = d.buses.find((y) => y.id === b.bus);
        if (!x || !x.uids.includes(uid))
            throw new HttpError(404, "not_found");
        x.boarded = x.boarded.filter((id) => id !== uid);
        if (on)
            x.boarded.push(uid);
        return x;
    });
    await busEvent(true);
    return json({ boarded: bus.boarded.length });
});
// Paste from a spreadsheet: one person per line,
//   e-mail (or full name) ; bus name ; flight number ; arrival (YYYY-MM-DD HH:MM)
// separated by tabs, semicolons or commas. Buses that don't exist yet are
// made with just their name; organizers add the rest afterwards.
route("POST", "transfers/import", async ({ req, user }) => {
    needAdmin(user);
    if (await limited("busimp:" + user.id, 30, 3600))
        throw new HttpError(429, "rate_limited");
    const b = await readJson(req, 200 * 1024);
    const lines = String(b.text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 3000);
    if (!lines.length)
        throw new HttpError(400, "empty");
    const people = (await allUsers()).filter((u) => !u.demo);
    const byEmail = new Map(people.map((u) => [String(u.email || "").toLowerCase(), u]));
    // Names pasted in capitals must still match: "ZOFIA" (I, not İ) and
    // "ÇAĞRI" fold to the same letters as "Zofia" and "Çağrı".
    const fold = (s) => String(s).replace(/İ/g, "i").toLowerCase().replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
    const byName = new Map();
    for (const u of people) {
        const k = fold(u.name);
        byName.set(k, byName.has(k) ? null : u); // two people with one name: ask for the e-mail
    }
    const rows = [];
    const missing = [];
    const flights = new Map();
    for (const line of lines) {
        const cells = line.split(line.includes("\t") ? "\t" : line.includes(";") ? ";" : ",").map((c) => c.trim().replace(/^"|"$/g, ""));
        const [who, busName = "", fno = "", fat = ""] = cells;
        if (/^(e-?mail|eposta|e-posta|name|ad|isim)$/i.test(who))
            continue; // header row
        const u = byEmail.get(who.toLowerCase()) || byName.get(fold(who));
        if (!u) {
            missing.push(clean(who, 80) || "?");
            continue;
        }
        if (fno || fat) {
            const at = fat.replace(" ", "T").slice(0, 16);
            try {
                flights.set(u.id, cleanFlight(fno, DATETIME_RE.test(at) ? at : ""));
            }
            catch { }
        }
        rows.push({ uid: u.id, bus: clean(busName, 40) });
    }
    const pushes = [];
    const result = await editBuses((d) => {
        let created = 0, assigned = 0;
        for (const r of rows) {
            if (!r.bus)
                continue;
            let bus = d.buses.find((x) => fold(x.name) === fold(r.bus));
            if (!bus) {
                if (d.buses.length >= BUS_MAX)
                    throw new HttpError(400, "too_many");
                bus = busFields({ id: newId(), createdAt: Date.now() }, { name: r.bus });
                d.buses.push(bus);
                created++;
            }
            const { fresh } = moveTo(d, [r.uid], bus.id);
            if (fresh.length) {
                assigned++;
                pushes.push([bus, r.uid]);
            }
        }
        return { created, assigned };
    });
    for (const [uid, f] of flights) {
        const u = await getUser(uid);
        if (u && f) {
            u.flight = f;
            await saveUser(u);
        }
    }
    await busEvent();
    const perBus = new Map();
    for (const [bus, uid] of pushes)
        perBus.set(bus, [...(perBus.get(bus) || []), uid]);
    for (const [bus, uids] of perBus)
        busPush(req, bus, "assigned", uids);
    return json({ ...result, flights: flights.size, matched: rows.length, missing: missing.slice(0, 50), missingCount: missing.length });
});
// ------------------------------------------------------------ push notifications
// Kinds a delegate can turn off one by one in Profile.
const NOTIFY_KINDS = ["sessions", "changes", "transfer", "announce", "messages"];
// Bus alerts used to ride on "changes": someone who turned those off keeps them off.
const notifyPrefs = (u) => Object.fromEntries(NOTIFY_KINDS.map((k) => [k, (u.notify?.[k] ?? (k === "transfer" ? u.notify?.changes : undefined)) !== false]));
const PUSH_TEXT = {
    tr: { soon: "10 dakika sonra başlıyor", ann: "Duyuru", changed: "Programda değişiklik", delayed: "Ertelendi", moved: "Yeri değişti", cancelled: "İptal edildi", scheduled: "Planlandığı gibi", newTime: "Yeni saat {t}", newPlace: "Yeni yer: {l}", reply: "Talebine yanıt geldi", match: "Yeni eşleşme", matchBody: "{n} ile eşleştin, merhaba de!", signup: "Yeni kayıt onay bekliyor", signupBody: "{n} uygulamaya katılmak istiyor.", approved: "Hesabın onaylandı", approvedBody: "EUROXPRO'27'ye hoş geldin! Uygulamayı açabilirsin.", test: "Bildirimler açık", testBody: "Oturumlar, duyurular ve mesajlar buraya gelecek.", report: "Yeni bildirim (şikayet)", reportBody: "{n} hakkında bir bildirim geldi.", newLogin: "Yeni cihazdan giriş", newLoginBody: "Organizatör hesabına {t} saatinde yeni bir cihazdan girildi. Sen değilsen şifreni değiştir ve Profil > Diğer tüm cihazlardan çık'a dokun.", bus: "Transfer", busAssigned: "Otobüsün belli oldu", bus_scheduled: "Yeni saat / bilgi", bus_boarding: "Biniş başladı", bus_departed: "Otobüs yola çıktı", bus_arrived: "Otobüs vardı" },
    en: { soon: "Starts in 10 minutes", ann: "Announcement", changed: "Programme change", delayed: "Delayed", moved: "Moved", cancelled: "Cancelled", scheduled: "Back on schedule", newTime: "New time {t}", newPlace: "New place: {l}", reply: "Your request got a reply", match: "New match", matchBody: "You matched with {n}, say hi!", signup: "New sign-up waiting", signupBody: "{n} wants to join the app.", approved: "Your account is approved", approvedBody: "Welcome to EUROXPRO'27! You can open the app now.", test: "Notifications are on", testBody: "Sessions, announcements and messages will show up here.", report: "New report", reportBody: "Someone reported {n}.", newLogin: "Sign-in from a new device", newLoginBody: "Your organizer account was signed in from a new device at {t}. If this wasn't you, change your password and tap Profile > Sign out all other devices.", bus: "Transfer", busAssigned: "Your bus is set", bus_scheduled: "Updated time / details", bus_boarding: "Boarding now", bus_departed: "Bus has left", bus_arrived: "Bus has arrived" },
    pl: { soon: "Zaczyna się za 10 minut", ann: "Ogłoszenie", changed: "Zmiana w programie", delayed: "Opóźnione", moved: "Przeniesione", cancelled: "Odwołane", scheduled: "Zgodnie z planem", newTime: "Nowa godzina {t}", newPlace: "Nowe miejsce: {l}", reply: "Twoje zgłoszenie ma odpowiedź", match: "Nowe dopasowanie", matchBody: "Masz dopasowanie z {n}, przywitaj się!", signup: "Nowa rejestracja czeka", signupBody: "{n} chce dołączyć do aplikacji.", approved: "Twoje konto zostało zatwierdzone", approvedBody: "Witamy na EUROXPRO'27! Możesz już otworzyć aplikację.", test: "Powiadomienia włączone", testBody: "Tu pojawią się sesje, ogłoszenia i wiadomości.", report: "Nowe zgłoszenie", reportBody: "Ktoś zgłosił użytkownika {n}.", newLogin: "Logowanie z nowego urządzenia", newLoginBody: "Na konto organizatora zalogowano się z nowego urządzenia ({t}). Jeśli to nie Ty, zmień hasło i wybierz Profil > Wyloguj inne urządzenia.", bus: "Transfer", busAssigned: "Twój autobus jest gotowy", bus_scheduled: "Nowa godzina / szczegóły", bus_boarding: "Trwa wsiadanie", bus_departed: "Autobus odjechał", bus_arrived: "Autobus dojechał" },
};
const pt = (u, k, vars = {}) => (PUSH_TEXT[u.lang] || PUSH_TEXT.en)[k].replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? "");
const short = (s, n = 140) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const tr = async (text, from, u) => (text && from !== u.lang ? (await translate(text, from, u.lang)).text : text);
const pushSubject = (req) => process.env.PUSH_SUBJECT || `https://${req.headers.get("x-forwarded-host") || req.headers.get("host") || "localhost"}`;
// Sends to everyone with a device who wants this kind. build(user) returns the message or null.
async function notify(kind, subject, build, only = null) {
    const ids = only ? only : await pushers();
    if (!ids.length)
        return 0;
    const users = (await cmd("MGET", ...ids.map((x) => "du:" + x))).map((r) => parse(r)).filter((u) => u && isActive(u) && notifyPrefs(u)[kind]);
    let sent = 0;
    for (let i = 0; i < users.length; i += 25) {
        const batch = users.slice(i, i + 25);
        const counts = await Promise.all(batch.map(async (u) => {
            const msg = await build(u);
            return msg ? sendToUser(u.id, msg, subject) : 0;
        }));
        sent += counts.reduce((a, b) => a + b, 0);
    }
    return sent;
}
const forPosition = (s, pos) => !s.audience?.length || !pos || s.audience.includes(pos);
const sessionStart = (day, s) => Date.parse(`${day.date}T${s.start}:00+03:00`);
// Sessions starting in the next 10 minutes. Runs from the cron route and,
// at most once a minute, alongside the app's own polling.
const REMIND_MS = 10 * 60000;
async function runReminders(subject, now = Date.now()) {
    const a = await loadAgenda();
    let sent = 0;
    for (const day of a.days)
        for (const s of day.sessions) {
            const until = sessionStart(day, s) - now;
            if (s.status === "cancelled" || until <= 0 || until > REMIND_MS + 60000)
                continue;
            if ((await cmd("SET", `drem:${s.id}:${day.date}T${s.start}`, "1", "EX", 2 * 86400, "NX")) !== "OK")
                continue;
            const wants = await planAudience(s.id);
            sent += await notify("sessions", subject, async (u) => wants(s, u)
                ? { title: await tr(s.title, "en", u), body: `${s.start} · ${await tr(s.location, "en", u)} · ${pt(u, "soon")}`, url: "/agenda/" + s.id, tag: "s-" + s.id }
                : null);
        }
    return sent;
}
let remindTried = 0;
function remindersSoon(subject) {
    if (Date.now() - remindTried < 55000)
        return; // per instance, so polling doesn't add a storage call every time
    remindTried = Date.now();
    background(async () => {
        if ((await cmd("SET", "dremlock", "1", "EX", 55, "NX")) === "OK")
            await runReminders(subject);
    });
}
route("GET", "push", async ({ user }) => json({ key: await publicKey(), subscribed: await hasSubscription(user.id), prefs: notifyPrefs(user) }));
route("POST", "push/subscribe", async ({ req, user }) => {
    const b = await readJson(req);
    if (!validSubscription(b.subscription))
        throw new HttpError(400, "bad_subscription");
    await saveSubscription(user.id, b.subscription);
    return json({ ok: true });
});
route("POST", "push/unsubscribe", async ({ req, user }) => {
    const b = await readJson(req);
    if (b.endpoint)
        await removeSubscription(user.id, b.endpoint);
    return json({ ok: true });
});
route("POST", "push/prefs", async ({ req, user }) => {
    const b = await readJson(req);
    user.notify = { ...notifyPrefs(user) };
    for (const k of NOTIFY_KINDS)
        if (typeof b[k] === "boolean")
            user.notify[k] = b[k];
    await saveUser(user);
    return json({ prefs: notifyPrefs(user) });
});
route("POST", "push/test", async ({ req, user }) => {
    if (await limited("ptest:" + user.id, 5, 300))
        throw new HttpError(429, "rate_limited");
    const sent = await sendToUser(user.id, { title: pt(user, "test"), body: pt(user, "testBody"), url: "/home", tag: "test" }, pushSubject(req));
    return json({ sent });
});
// Called every few minutes by a scheduler (see .github/workflows/app-reminders.yml).
route("GET", "push/cron", async ({ req, url }) => {
    if (!cronAllowed(req, url)) {
        secLog("cron_denied", req);
        throw new HttpError(401, "unauthorized");
    }
    // Testing aid outside Vercel: ?now=2027-04-01T09:52 (Antalya time).
    const sim = !process.env.VERCEL && url.searchParams.get("now") ? Date.parse(url.searchParams.get("now") + ":00+03:00") : NaN;
    return json({ sent: await runReminders(pushSubject(req), Number.isNaN(sim) ? Date.now() : sim) });
}, true);
// ------------------------------------------------------------ health watch and alerts
// Counters per minute (server errors, refused requests, sign-ups), kept per
// instance and written to storage at most every 10 s.
const statBuf = {};
let statFlushAt = 0;
function countStat(kind, n = 1) {
    statBuf[kind] = (statBuf[kind] || 0) + n;
    if (Date.now() - statFlushAt < 10000)
        return;
    statFlushAt = Date.now();
    const minute = Math.floor(Date.now() / 60000);
    const entries = Object.entries(statBuf);
    for (const [k] of entries)
        delete statBuf[k];
    background(() => pipe(...entries.flatMap(([k, v]) => [["INCRBY", `dstat:${k}:${minute}`, v], ["EXPIRE", `dstat:${k}:${minute}`, 7200]])));
}
// ------------------------------------------------------------ security log
// Suspicious or sensitive events (wrong passwords, blocked origins, floods,
// password resets, organizer changes) are kept as the latest 500 lines in
// "dsec", shown to organizers on /admin/health, and written to the Vercel
// log as JSON ("security"). The address is shortened (last part dropped).
// The same event from one address is written at most 5 times a minute per
// server instance, so a flood can't wash older lines out of the list.
const SEC_KEPT = 500;
const secSeen = new Map();
const maskIp = (ip) => (ip.includes(":") ? ip.split(":").slice(0, 3).join(":") + "::" : ip.replace(/\.\d+$/, ".0"));
function secLog(type, req, data = {}) {
    countStat("sec_" + type);
    const ip = maskIp(clientIp(req));
    const k = type + "|" + ip, now = Date.now();
    const e = secSeen.get(k);
    if (e && now - e.at < 60000 && ++e.n > 5)
        return;
    if (!e || now - e.at >= 60000) {
        if (secSeen.size > 20000)
            secSeen.clear();
        secSeen.set(k, { at: now, n: 1 });
    }
    const line = { at: now, type, ip, ua: String(req.headers.get("user-agent") || "").slice(0, 100), ...data };
    console.warn(JSON.stringify({ security: type, ...line }));
    background(() => pipe(["LPUSH", "dsec", JSON.stringify(line)], ["LTRIM", "dsec", 0, SEC_KEPT - 1]));
}
// What the security set-up looks like right now: on/off only, never a value.
function securityConfig() {
    const env = process.env;
    return [
        { id: "storage", ok: !!(env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL) },
        { id: "turnstile", ok: !!turnstileSiteKey() },
        { id: "cronSecret", ok: String(env.CRON_SECRET || "").length >= 16 },
        { id: "appUrl", ok: /^https:\/\//.test(env.APP_URL || "") },
        { id: "mail", ok: !!mailProvider() },
        { id: "integration", ok: !env.INTEGRATION_TOKEN || integrationToken() !== "", optional: true },
        { id: "demoOff", ok: env.DEMO_USERS === "0", optional: true },
    ];
}
async function statSum(kind, minutes) {
    const now = Math.floor(Date.now() / 60000);
    const keys = Array.from({ length: minutes }, (_, i) => `dstat:${kind}:${now - i}`);
    return (await cmd("MGET", ...keys)).reduce((a, v) => a + (Number(v) || 0), 0);
}
// Thresholds: what counts as "someone should look at this".
const MON = { errors10: 20, throttled10: 300, signups60: 100, slowMs: 1500, mailPct: 80, loginFails15: 60 };
const MON_TEXT = {
    tr: {
        title: "EUROXPRO'27 uygulama uyarısı",
        storage: "Veritabanına ulaşılamıyor. Uygulama şu an çalışmıyor olabilir (Upstash kotası dolmuş olabilir).",
        slow: "Veritabanı yavaş yanıt veriyor ({v} ms). Gerekirse yönetim panelinden yük modunu aç.",
        errors: "Son 10 dakikada {v} sunucu hatası oldu.",
        throttled: "Son 10 dakikada {v} istek hız sınırına takıldı. Bir saldırı ya da hatalı bir cihaz olabilir.",
        signups: "Son 1 saatte {v} kayıt geldi. Bot olabilir, onay bekleyenleri kontrol et.",
        mail: "Bugünkü e-posta kotasının %{v}'i kullanıldı.",
        mailOff: "E-posta ayarı yok: kayıt ve onay e-postaları gönderilmiyor.",
        loginFails: "Son 15 dakikada {v} hatalı giriş denemesi oldu. Şifre denemesi saldırısı olabilir; Sistem durumu > Güvenlik kayıtları'na bak.",
    },
    en: {
        title: "EUROXPRO'27 app alert",
        storage: "The database can't be reached. The app may be down (the Upstash quota may be used up).",
        slow: "The database is answering slowly ({v} ms). Turn on load mode in the organizer panel if needed.",
        errors: "{v} server errors in the last 10 minutes.",
        throttled: "{v} requests hit the rate limit in the last 10 minutes. Possibly an attack or a faulty device.",
        signups: "{v} sign-ups in the last hour. Possibly bots: check the waiting list.",
        mail: "{v}% of today's e-mail quota is used.",
        mailOff: "No e-mail settings: sign-up and approval e-mails are not sent.",
        loginFails: "{v} failed sign-ins in the last 15 minutes. Possibly password guessing: see System status > Security log.",
    },
};
const monText = (lang, id, v) => (MON_TEXT[lang] || MON_TEXT.en)[id].replace("{v}", String(v));
async function runMonitor(subject, appUrl) {
    const checks = [];
    const add = (id, level, value) => checks.push({ id, level, value });
    const t0 = Date.now();
    try {
        await cmd("SET", "dmonping", String(t0), "EX", 600);
        await cmd("GET", "dmonping");
    }
    catch (e) {
        console.error("[monitor] storage", e.message);
        add("storage", "crit", 0);
        const result = { at: Date.now(), ok: false, checks };
        // No storage: no push either (keys live there). E-mail goes out
        // without the quota counter, at most once per instance per hour.
        if (Date.now() - lastStorageMail > 3600000 && mailProvider()) {
            lastStorageMail = Date.now();
            await sendMail({ to: signupRecipients(), subject: MON_TEXT.tr.title, text: `${MON_TEXT.tr.storage}\n\n${MON_TEXT.en.storage}\n\n${appUrl}` }).catch(() => { });
        }
        return result;
    }
    const ms = Date.now() - t0;
    add("slow", ms > MON.slowMs ? "warn" : "ok", ms);
    const [errors, throttled, signups, loginFails] = await Promise.all([statSum("500", 10), statSum("429", 10), statSum("signup", 60), statSum("sec_login_failed", 15)]);
    add("errors", errors >= MON.errors10 ? "warn" : "ok", errors);
    add("loginFails", loginFails >= MON.loginFails15 ? "warn" : "ok", loginFails);
    add("throttled", throttled >= MON.throttled10 ? "warn" : "ok", throttled);
    add("signups", signups >= MON.signups60 ? "warn" : "ok", signups);
    const kind = mailProvider();
    if (!kind)
        add("mailOff", "info", 0);
    else {
        const max = Number(process.env.MAIL_DAILY_MAX) || (kind === "smtp" ? 450 : 95);
        const used = Number(await cmd("GET", "dmail:" + new Date().toISOString().slice(0, 10))) || 0;
        const pct = Math.round((used / max) * 100);
        add("mail", pct >= MON.mailPct ? "warn" : "ok", pct);
    }
    const settings = await loadSettings();
    const result = { at: Date.now(), ok: !checks.some((c) => c.level === "warn" || c.level === "crit"), lite: settings.lite, checks };
    await cmd("SET", "dmon", JSON.stringify(result), "EX", 86400);
    // Each problem alerts the organizers at most once an hour.
    const bad = checks.filter((c) => c.level === "warn");
    const fresh = [];
    for (const c of bad)
        if ((await cmd("SET", "dmonal:" + c.id, "1", "EX", 3600, "NX")) === "OK")
            fresh.push(c);
    if (fresh.length) {
        const admins = await organizerIds();
        await notify("messages", subject, (p) => ({ title: monText(p.lang, "title"), body: fresh.map((c) => monText(p.lang, c.id, c.value)).join(" "), url: "/admin/health", tag: "health" }), admins);
        if (kind && (await mailQuota(1))) {
            const text = [...fresh.map((c) => "- " + monText("tr", c.id, c.value)), "", ...fresh.map((c) => "- " + monText("en", c.id, c.value)), "", `${appUrl}/admin/health`].join("\n");
            await sendMail({ to: signupRecipients(), subject: MON_TEXT.tr.title, text }).catch((e) => console.error("[monitor mail]", e.message));
        }
    }
    await flushSignupDigest(appUrl).catch(() => { });
    return result;
}
let lastStorageMail = 0;
// Any open phone keeps the watch going: every 5 minutes one sync (whichever
// gets the lock) runs the checks after its answer is sent.
let monCheckedAt = 0;
function maybeMonitor(req) {
    if (Date.now() - monCheckedAt < 60000)
        return;
    monCheckedAt = Date.now();
    const subject = pushSubject(req), appUrl = appAddress(req);
    background(async () => {
        if ((await cmd("SET", "dmonlock", "1", "EX", 300, "NX")) === "OK")
            await runMonitor(subject, appUrl);
    });
}
// For an outside scheduler (GitHub Actions): answers 503 when something is
// wrong, so the failed run e-mails the repository owner even if the app
// itself can't send anything.
route("GET", "health/check", async ({ req, url }) => {
    if (!cronAllowed(req, url)) {
        secLog("cron_denied", req);
        throw new HttpError(401, "unauthorized");
    }
    // At most one real check a minute, however often this is called.
    let r = null;
    try {
        if ((await cmd("SET", "dmoncheck", "1", "EX", 60, "NX")) !== "OK")
            r = parse(await cmd("GET", "dmon"));
    }
    catch { }
    r ??= await runMonitor(pushSubject(req), appAddress(req));
    const crit = r.checks.some((c) => c.level === "crit");
    return json({ ok: r.ok, checks: r.checks.map(({ id, level, value }) => ({ id, level, value })) }, crit ? 503 : 200);
}, true);
// ------------------------------------------------------------ delegate roster (integration)
// The organizers' own list of registered delegates, brought in from outside
// (registration form export, Excel, Google Sheets, another system) and kept
// in one hash: drost {e-mail -> entry}. Entries are matched to app accounts
// by e-mail, now and whenever someone signs up later, so the official LC,
// country, position, flight and bus fill in on their own. Parsing and the
// KVKK field filter live in lib/roster.js.
//
// Two ways in, same code path:
//   - organizers paste or upload a file in /admin/roster (preview first);
//   - another system calls /api/integration/* with INTEGRATION_TOKEN.
const ROSTER_LOG_KEPT = 30;
async function loadRoster() {
    const raw = hashToObject(await cmd("HGETALL", "drost"));
    const out = new Map();
    for (const [email, v] of Object.entries(raw)) {
        const e = parse(v);
        if (e)
            out.set(email, e);
    }
    return out;
}
async function rosterEntry(email) {
    return email ? parse(await cmd("HGET", "drost", String(email).toLowerCase())) : null;
}
// Fill an account from its roster entry. Organizer-official fields (country,
// the roster mark) always follow the list; what the delegate typed in
// themselves (LC, position, flight) is only filled when it is empty.
function applyRoster(u, e) {
    let changed = false;
    const set = (k, v) => {
        if (v && u[k] !== v) {
            u[k] = v;
            changed = true;
        }
    };
    if (!u.entity)
        set("entity", e.entity);
    if (!u.position)
        set("position", e.position);
    set("country", e.country);
    if (!u.roster) {
        u.roster = true;
        changed = true;
    }
    if (!flightOf(u) && (e.arrivalFlight || e.arrivalAt)) {
        try {
            const f = cleanFlight(e.arrivalFlight, e.arrivalAt);
            if (f) {
                u.flight = f;
                changed = true;
            }
        }
        catch { }
    }
    return changed;
}
// Put roster people on the bus their entry names, unless an organizer has
// already seated them somewhere (the transfer screen wins over the list).
async function seatFromRoster(req, pairs) {
    const want = pairs.filter(([, bus]) => bus);
    if (!want.length)
        return 0;
    const pushes = [];
    const fold = (s) => String(s).replace(/İ/g, "i").toLowerCase().replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
    await editBuses((d) => {
        const seated = new Set(d.buses.flatMap((b) => b.uids));
        for (const [uid, name] of want) {
            if (seated.has(uid))
                continue;
            let bus = d.buses.find((x) => fold(x.name) === fold(name));
            if (!bus) {
                if (d.buses.length >= BUS_MAX)
                    continue;
                bus = busFields({ id: newId(), createdAt: Date.now() }, { name });
                d.buses.push(bus);
            }
            const { fresh } = moveTo(d, [uid], bus.id);
            if (fresh.length) {
                seated.add(uid);
                pushes.push([bus, uid]);
            }
        }
    });
    if (!pushes.length)
        return 0;
    await busEvent();
    const perBus = new Map();
    for (const [bus, uid] of pushes)
        perBus.set(bus, [...(perBus.get(bus) || []), uid]);
    for (const [bus, uids] of perBus)
        busPush(req, bus, "assigned", uids);
    return pushes.length;
}
// Write entries, link them to existing accounts and record who did it.
async function importRoster(req, entries, { replace = false, by, source }) {
    return withLock("roster", async () => {
        const before = await loadRoster();
        const fresh = entries.filter((e) => !before.has(e.email)).length;
        if (!replace && before.size + fresh > ROSTER_MAX)
            throw new HttpError(400, "too_many");
        const now = Date.now();
        const merged = entries.map((e) => ({ ...(replace ? {} : before.get(e.email)), ...e, src: source, at: now }));
        if (replace)
            await cmd("DEL", "drost");
        for (let i = 0; i < merged.length; i += 400)
            await cmd("HSET", "drost", ...merged.slice(i, i + 400).flatMap((e) => [e.email, JSON.stringify(e)]));
        // Link to accounts that already exist.
        const byEmail = new Map(merged.map((e) => [e.email, e]));
        const users = (await allUsers()).filter((u) => !u.demo);
        const changed = [];
        const seats = [];
        for (const u of users) {
            const e = byEmail.get(String(u.email || "").toLowerCase());
            if (!e)
                continue;
            if (applyRoster(u, e))
                changed.push(u);
            seats.push([u.id, e.bus]);
        }
        // With "replace", people who dropped off the list lose the mark.
        if (replace)
            for (const u of users)
                if (u.roster && !byEmail.has(String(u.email || "").toLowerCase())) {
                    delete u.roster;
                    changed.push(u);
                }
        for (let i = 0; i < changed.length; i += 200)
            await pipe(...changed.slice(i, i + 200).map((u) => { const { blocked: _b, blockedBy: _bb, ...rec } = u; return ["SET", "du:" + u.id, JSON.stringify(rec)]; }), usersChanged(...changed.slice(i, i + 200).map((u) => u.id)));
        if (changed.length) {
            forget("listed", "hall", "world", "qboard");
            await pushEvent({ at: now, type: "users" });
        }
        const seated = await seatFromRoster(req, seats).catch(() => 0);
        const result = { total: merged.length, added: replace ? merged.length : fresh, updated: replace ? 0 : merged.length - fresh, linked: seats.length, profiles: changed.length, seated, replace };
        await pipe(["LPUSH", "drostlog", JSON.stringify({ at: now, by, source, ...result })], ["LTRIM", "drostlog", 0, ROSTER_LOG_KEPT - 1]);
        return result;
    });
}
function rosterRows(roster, users) {
    const byEmail = new Map(users.filter((u) => !u.demo).map((u) => [String(u.email || "").toLowerCase(), u]));
    return [...roster.values()].map((e) => {
        const u = byEmail.get(e.email);
        return { ...e, user: u ? { id: u.id, name: u.name, status: statusOf(u), createdAt: u.createdAt || 0 } : null };
    }).sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email, "tr"));
}
route("GET", "admin/roster", async ({ user }) => {
    needAdmin(user);
    const [roster, users, log, settings] = await Promise.all([loadRoster(), allUsers(), cmd("LRANGE", "drostlog", 0, 9), loadSettings()]);
    const rows = rosterRows(roster, users);
    const onList = new Set(roster.keys());
    const notOnList = users.filter((u) => !u.demo && u.role !== "admin" && !onList.has(String(u.email || "").toLowerCase())).length;
    return json({
        entries: rows,
        counts: {
            total: rows.length,
            signedUp: rows.filter((r) => r.user).length,
            notSignedUp: rows.filter((r) => !r.user).length,
            pending: rows.filter((r) => r.user?.status === "pending").length,
            notOnList,
        },
        log: log.map((x) => parse(x)).filter(Boolean),
        settings: { rosterApprove: settings.rosterApprove === true },
        integration: !!integrationToken(),
    });
});
// dryRun: parse and report what would happen, write nothing.
route("POST", "admin/roster/import", async ({ req, user }) => {
    needAdmin(user);
    if (await limited("rostimp:" + user.id, 60, 3600))
        throw new HttpError(429, "rate_limited");
    const b = await readJson(req, 2 * 1024 * 1024);
    const r = parseRoster(String(b.text || ""));
    if (r.error)
        throw new HttpError(400, r.error);
    if (!r.entries.length)
        throw new HttpError(400, "no_rows");
    const replace = b.replace === true;
    if (b.dryRun) {
        const [roster, users] = await Promise.all([loadRoster(), allUsers()]);
        const emails = new Set(users.filter((u) => !u.demo).map((u) => String(u.email || "").toLowerCase()));
        return json({
            preview: {
                rows: r.rows,
                valid: r.entries.length,
                added: r.entries.filter((e) => !roster.has(e.email)).length,
                updated: replace ? 0 : r.entries.filter((e) => roster.has(e.email)).length,
                removed: replace ? [...roster.keys()].filter((k) => !r.entries.some((e) => e.email === k)).length : 0,
                linked: r.entries.filter((e) => emails.has(e.email)).length,
                fields: r.fields,
                ignored: r.ignored,
                blocked: r.blocked,
                problems: r.problems.slice(0, 30),
                problemCount: r.problems.length,
                sample: r.entries.slice(0, 5),
            },
        });
    }
    const result = await importRoster(req, r.entries, { replace, by: user.name, source: "file" });
    return json({ result, problems: r.problems.slice(0, 30), problemCount: r.problems.length });
});
route("POST", "admin/roster/delete", async ({ req, user }) => {
    needAdmin(user);
    const b = await readJson(req);
    const users = (await allUsers()).filter((u) => u.roster && !u.demo);
    let gone;
    if (b.all === true) {
        await cmd("DEL", "drost");
        gone = users;
    }
    else {
        const email = clean(b.email, 120).toLowerCase();
        if (!(await cmd("HDEL", "drost", email)))
            throw new HttpError(404, "not_found");
        gone = users.filter((u) => String(u.email || "").toLowerCase() === email);
    }
    for (const u of gone)
        delete u.roster;
    if (gone.length)
        await pipe(...gone.map((u) => { const { blocked: _b, blockedBy: _bb, ...rec } = u; return ["SET", "du:" + u.id, JSON.stringify(rec)]; }), usersChanged(...gone.map((u) => u.id)));
    await pipe(["LPUSH", "drostlog", JSON.stringify({ at: Date.now(), by: user.name, source: b.all === true ? "clear" : "delete", total: b.all === true ? 0 : 1 })], ["LTRIM", "drostlog", 0, ROSTER_LOG_KEPT - 1]);
    return json({ ok: true });
});
// Approve everyone waiting whose e-mail is on the list.
route("POST", "admin/roster/approve", async ({ req, user }) => {
    needAdmin(user);
    const roster = await loadRoster();
    const waiting = (await allUsers()).filter((u) => statusOf(u) === "pending" && roster.has(String(u.email || "").toLowerCase()));
    const now = Date.now();
    for (const u of waiting)
        Object.assign(u, { status: "active", approvedBy: user.name, approvedAt: now });
    if (waiting.length) {
        await pipe(...waiting.map((u) => ["SET", "du:" + u.id, JSON.stringify(u)]), usersChanged(...waiting.map((u) => u.id)));
        forget("listed", "hall", "world", "qboard");
        await pushEvent({ at: now, type: "users" });
        const subject = pushSubject(req);
        background(() => notify("messages", subject, (p) => ({ title: pt(p, "approved"), body: pt(p, "approvedBody"), url: "/home", tag: "approved" }), waiting.map((u) => u.id)));
        const appUrl = appAddress(req);
        background(() => mailApproved(waiting, appUrl));
    }
    return json({ approved: waiting.length });
});
// Everyone in one table: app accounts and roster people who haven't signed
// up yet. Built on the server so formula-looking cells are made safe.
const EXPORT_COLS = ["email", "name", "entity", "country", "position", "app_status", "on_list", "signed_up", "approved", "kvkk_consent", "bus", "arrival_flight", "arrival", "departure_flight", "departure", "hotel", "room", "phone", "ref", "note"];
async function exportTable() {
    const [roster, users, { buses }] = await Promise.all([loadRoster(), allUsers(), loadBuses()]);
    const busOf = new Map(buses.flatMap((b) => b.uids.map((id) => [id, b.name])));
    const iso = (ms) => (ms ? new Date(ms + 3 * 3600000).toISOString().slice(0, 16).replace("T", " ") : "");
    const t = (s) => String(s || "").replace("T", " ");
    const rows = [];
    const seen = new Set();
    for (const u of users) {
        if (u.demo)
            continue;
        const email = String(u.email || "").toLowerCase();
        const e = roster.get(email) || {};
        seen.add(email);
        rows.push({
            email, name: u.name, entity: u.entity || e.entity || "", country: u.country || countryCode(u) || e.country || "", position: u.position || e.position || "",
            app_status: u.role === "admin" ? "organizer" : statusOf(u), on_list: roster.has(email) ? "yes" : "", signed_up: iso(u.createdAt), approved: iso(u.approvedAt), kvkk_consent: iso(u.consent?.kvkkAt),
            bus: busOf.get(u.id) || e.bus || "", arrival_flight: flightOf(u)?.no || e.arrivalFlight || "", arrival: t(flightOf(u)?.at || e.arrivalAt), departure_flight: e.departureFlight || "", departure: t(e.departureAt),
            hotel: e.hotel || "", room: e.room || "", phone: e.phone || u.card?.phone || "", ref: e.ref || "", note: e.note || "",
        });
    }
    for (const e of roster.values()) {
        if (seen.has(e.email))
            continue;
        rows.push({
            email: e.email, name: e.name || "", entity: e.entity || "", country: e.country || "", position: e.position || "", app_status: "not_signed_up", on_list: "yes", signed_up: "", approved: "", kvkk_consent: "",
            bus: e.bus || "", arrival_flight: e.arrivalFlight || "", arrival: t(e.arrivalAt), departure_flight: e.departureFlight || "", departure: t(e.departureAt), hotel: e.hotel || "", room: e.room || "", phone: e.phone || "", ref: e.ref || "", note: e.note || "",
        });
    }
    return rows.sort((a, b) => a.name.localeCompare(b.name, "tr"));
}
route("GET", "admin/export", async ({ user }) => {
    needAdmin(user);
    const rows = await exportTable();
    return json({ csv: toCsv([EXPORT_COLS, ...rows.map((r) => EXPORT_COLS.map((c) => r[c]))]), count: rows.length });
});
// ---- machine-to-machine: Google Sheets (Apps Script), a registration
// platform or any script. Off until INTEGRATION_TOKEN (24+ characters) is set
// on Vercel. Send it as "Authorization: Bearer <token>". No cookies, no
// browser: the origin check doesn't apply because such callers send none.
function integrationToken() {
    const t = String(process.env.INTEGRATION_TOKEN || "").trim();
    return t.length >= 24 ? t : "";
}
async function integrationAuth(req) {
    const t = integrationToken();
    if (!t)
        throw new HttpError(404, "not_found");
    if (await limited("integ:" + clientIp(req), 120, 3600))
        throw new HttpError(429, "rate_limited");
    const got = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") || "")?.[1]?.trim() || "";
    const a = Buffer.from(sha256(got), "hex"), b = Buffer.from(sha256(t), "hex");
    if (!got || !timingSafeEqual(a, b)) {
        countStat("integ_denied");
        throw new HttpError(401, "unauthorized");
    }
}
route("GET", "integration/delegates", async ({ req }) => {
    await integrationAuth(req);
    const rows = await exportTable();
    return json({ delegates: rows, count: rows.length, at: Date.now() }, 200, { "cache-control": "no-store" });
}, true);
// Body: { delegates: [{ email, name, entity, country, position, arrivalFlight,
// arrivalAt, departureFlight, departureAt, hotel, room, bus, phone, ref, note }],
// replace?: bool } or { csv: "<file text>", replace?: bool }.
route("POST", "integration/roster", async ({ req }) => {
    await integrationAuth(req);
    const b = await readJson(req, 2 * 1024 * 1024);
    let entries = [], problems = [];
    if (typeof b.csv === "string") {
        const r = parseRoster(b.csv);
        if (r.error)
            throw new HttpError(400, r.error);
        ({ entries, problems } = r);
    }
    else if (Array.isArray(b.delegates)) {
        const map = new Map();
        b.delegates.slice(0, ROSTER_MAX).forEach((d, i) => {
            const { entry, error } = cleanEntry(d && typeof d === "object" ? d : {});
            if (error)
                problems.push({ line: i + 1, error });
            else
                map.set(entry.email, { ...map.get(entry.email), ...entry });
        });
        entries = [...map.values()];
    }
    if (!entries.length)
        throw new HttpError(400, "no_rows");
    const result = await importRoster(req, entries, { replace: b.replace === true, by: "integration", source: "api" });
    return json({ result, problems: problems.slice(0, 50), problemCount: problems.length });
}, true);
// ------------------------------------------------------------ organizer panel (/admin in the app)
// Sign-up approval, people management, app settings and chat moderation.
// Every route checks the organizer role here, not only in the app.
const adminView = (u, seen = 0) => ({ ...me(u), createdAt: u.createdAt || 0, lastSeen: seen, owner: isOwner(u) && u.role === "admin", demo: !!u.demo, approvedBy: u.approvedBy || "", approvedAt: u.approvedAt || 0, consentAt: u.consent?.kvkkAt || 0, consentV: u.consent?.v || "", roster: !!u.roster, country: u.country || "" });
async function adminUsers() {
    const ids = await cmd("SMEMBERS", "dusers");
    if (!ids.length)
        return [];
    const [users, seen] = await Promise.all([usersByIds(ids), pipe(...ids.map((x) => ["ZSCORE", "dpres", x]))]);
    const at = new Map(ids.map((x, i) => [x, Number(seen[i]) || 0]));
    return users.filter((u) => !(u.demo && !demoOn())).map((u) => adminView(u, at.get(u.id)));
}
route("GET", "admin/overview", async ({ user }) => {
    needAdmin(user);
    const now = Date.now();
    const [users, settings, extra] = await Promise.all([
        adminUsers(),
        loadSettings(),
        pipe(["LLEN", "dm:" + GENERAL], ["SCARD", "dqplayers"], ["LRANGE", "dqids", 0, 499], ["LRANGE", "dresids", 0, 999], ["LRANGE", "dreps", 0, 199]),
    ]);
    const [qs, rs, reps] = await Promise.all([
        extra[2].length ? cmd("MGET", ...extra[2].map((x) => "dq:" + x)) : [],
        extra[3].length ? cmd("MGET", ...extra[3].map((x) => "dres:" + x)) : [],
        extra[4].length ? cmd("MGET", ...extra[4].map((x) => "drep:" + x)) : [],
    ]);
    const by = (st) => users.filter((u) => u.status === st).length;
    return json({
        settings,
        counts: {
            users: users.length,
            pending: by("pending"),
            active: by("active"),
            suspended: by("suspended"),
            rejected: by("rejected"),
            admins: users.filter((u) => u.role === "admin").length,
            online: users.filter((u) => now - u.lastSeen < ONLINE_MS).length,
            today: users.filter((u) => now - u.createdAt < 86400000).length,
            messages: Number(extra[0]) || 0,
            questPlayers: Number(extra[1]) || 0,
            requestsOpen: qs.map((r) => parse(r)).filter((q) => q?.status === "open").length,
            reservations: rs.map((r) => parse(r)).filter((r) => r?.status === "reserved").length,
            reportsOpen: reps.map((r) => parse(r)).filter((r) => r?.status === "open").length,
        },
        health: parse(await cmd("GET", "dmon")),
        pending: users.filter((u) => u.status === "pending").sort((a, b) => a.createdAt - b.createdAt),
    });
});
route("GET", "admin/users", async ({ user }) => {
    needAdmin(user);
    const users = await adminUsers();
    users.sort((a, b) => b.createdAt - a.createdAt);
    return json({ users });
});
route("GET", "admin/users/([\\w-]+)", async ({ user, m }) => {
    needAdmin(user);
    const u = await getUser(m[1]);
    if (!u)
        throw new HttpError(404, "not_found");
    const [seen, quest, matches, convs] = await Promise.all([cmd("ZSCORE", "dpres", u.id), questOf(u.id), cmd("SCARD", "dmatch:" + u.id), cmd("SCARD", "dconvs:" + u.id)]);
    const reg = await rosterEntry(u.email);
    return json({ user: { ...adminView(u, Number(seen) || 0), bio: u.bio || "", points: quest.points, stations: quest.done.length, matches: Number(matches) || 0, chats: Number(convs) || 0, reg } });
});
// Change status, role or profile fields of someone else.
route("POST", "admin/users/([\\w-]+)", async ({ req, user, m }) => {
    needAdmin(user);
    const u = await getUser(m[1]);
    if (!u)
        throw new HttpError(404, "not_found");
    const b = await readJson(req);
    const self = u.id === user.id;
    const before = statusOf(u);
    if (b.role !== undefined && b.role !== u.role) {
        if (!["admin", "delegate"].includes(b.role) || u.demo)
            throw new HttpError(400, "bad_role");
        if (self)
            throw new HttpError(403, "self");
        if (isOwner(u))
            throw new HttpError(403, "owner");
        u.role = b.role;
        if (u.role === "admin")
            u.status = "active";
        else
            delete u.title;
    }
    if (b.status !== undefined && b.status !== before) {
        if (!STATUSES.includes(b.status))
            throw new HttpError(400, "bad_status");
        if (self)
            throw new HttpError(403, "self");
        if (u.role === "admin")
            throw new HttpError(403, "is_admin");
        u.status = b.status;
        if (b.status === "active") {
            u.approvedBy = user.name;
            u.approvedAt = Date.now();
        }
    }
    if (b.name !== undefined) {
        const name = clean(b.name, 60);
        if (name.length < 2)
            throw new HttpError(400, "name_required");
        u.name = name;
    }
    if (b.entity !== undefined)
        u.entity = clean(b.entity, 60);
    if (b.position !== undefined)
        u.position = POSITIONS.includes(b.position) ? b.position : "";
    if (b.title !== undefined && u.role === "admin")
        u.title = clean(b.title, 40);
    if (b.bio !== undefined) {
        u.bio = clean(b.bio, 160);
        u.bioLang = u.bioLang || u.lang;
    }
    if (b.meet !== undefined)
        u.meet = Boolean(b.meet);
    if (b.look !== undefined)
        u.look = cleanLook(b.look);
    if (b.photo === "") {
        await cmd("DEL", "dph:" + u.id);
        u.photoV = 0;
    }
    await saveUser(u);
    await pushEvent({ at: Date.now(), type: "users" });
    if (before !== "active" && statusOf(u) === "active" && !u.demo) {
        const subject = pushSubject(req);
        background(() => notify("messages", subject, (p) => ({ title: pt(p, "approved"), body: pt(p, "approvedBody"), url: "/home", tag: "approved" }), [u.id]));
        const appUrl = appAddress(req);
        background(() => mailApproved([u], appUrl));
    }
    if (b.role !== undefined || b.status !== undefined)
        secLog("admin_user_changed", req, { by: user.email, email: u.email, role: u.role, status: statusOf(u) });
    return json({ user: adminView(u) });
});
// Approve everyone who is waiting.
route("POST", "admin/approve-all", async ({ req, user }) => {
    needAdmin(user);
    const waiting = (await allUsers()).filter((u) => statusOf(u) === "pending");
    const now = Date.now();
    for (const u of waiting)
        Object.assign(u, { status: "active", approvedBy: user.name, approvedAt: now });
    if (waiting.length) {
        await pipe(...waiting.map((u) => ["SET", "du:" + u.id, JSON.stringify(u)]), usersChanged(...waiting.map((u) => u.id)));
        await pushEvent({ at: now, type: "users" });
        const subject = pushSubject(req);
        background(() => notify("messages", subject, (p) => ({ title: pt(p, "approved"), body: pt(p, "approvedBody"), url: "/home", tag: "approved" }), waiting.map((u) => u.id)));
        const appUrl = appAddress(req);
        background(() => mailApproved(waiting, appUrl));
    }
    return json({ approved: waiting.length });
});
// A new password for someone who forgot theirs; the organizer passes it on.
route("POST", "admin/users/([\\w-]+)/password", async ({ req, user, m }) => {
    needAdmin(user);
    const u = await getUser(m[1]);
    if (!u || u.demo)
        throw new HttpError(404, "not_found");
    if (isOwner(u) && u.role === "admin" && u.id !== user.id)
        throw new HttpError(403, "owner");
    const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
    const password = Array.from(randomBytes(10), (x) => alphabet[x % alphabet.length]).join("");
    const { hash, salt } = await hashPasswordAsync(password);
    u.passHash = hash;
    u.salt = salt;
    u.sv = (u.sv || 0) + 1; // signs out every device that used the old password
    // A handed-out password is temporary: it works for 48 hours, and the
    // delegate is asked to pick their own right after signing in with it.
    u.mustChange = true;
    u.tempUntil = Date.now() + 48 * 3600 * 1000;
    await saveUser(u);
    await cmd("DEL", failKey(u.email));
    secLog("admin_password_reset", req, { by: user.email, email: u.email });
    return json({ password, validHours: 48 });
});
// Remove an account for good: profile, photo, e-mail, Meet and Quest data.
// Messages already sent stay in the chats they were sent to.
route("POST", "admin/users/([\\w-]+)/delete", async ({ user, m }) => {
    needAdmin(user);
    const u = await getUser(m[1]);
    if (!u)
        throw new HttpError(404, "not_found");
    if (u.id === user.id)
        throw new HttpError(403, "self");
    if (isOwner(u) && u.role === "admin")
        throw new HttpError(403, "owner");
    // Take them off the "who starred it" list of each session in their programme.
    const planned = await cmd("SMEMBERS", "dplan:" + u.id);
    if (planned.length)
        await pipe(...planned.map((sid) => ["SREM", "dplanby:" + sid, u.id]));
    await pipe(["DEL", "du:" + u.id, "dph:" + u.id, "dsw:" + u.id, "dlk:" + u.id, "dmatch:" + u.id, "dqst:" + u.id, "dr:" + u.id, "dblk:" + u.id, "dblkby:" + u.id, "dpush:" + u.id, "dqu:" + u.id, "dresu:" + u.id, "dplan:" + u.id, "dcon:" + u.id, ...(u.cardTok ? ["dctok:" + u.cardTok] : [])], ["SREM", "dplanners", u.id], ["SREM", "dusers", u.id], ["SREM", "dpushers", u.id], ["SREM", "dqplayers", u.id], ["ZREM", "dpres", u.id], usersChanged(u.id), ...(u.email ? [["DEL", "de:" + u.email]] : []));
    await pushEvent({ at: Date.now(), type: "users" });
    return json({ ok: true });
});
route("GET", "admin/health", async ({ req, user, url }) => {
    needAdmin(user);
    let r = parse(await cmd("GET", "dmon"));
    if (!r || Date.now() - r.at > 5 * 60000 || url.searchParams.get("fresh"))
        r = await runMonitor(pushSubject(req), appAddress(req));
    return json({ health: r, thresholds: MON, settings: await loadSettings() });
});
route("GET", "admin/security", async ({ user }) => {
    needAdmin(user);
    const raw = await cmd("LRANGE", "dsec", 0, 199);
    return json({ events: raw.map((r) => parse(r)).filter(Boolean), config: securityConfig() });
});
route("GET", "admin/reports", async ({ user }) => {
    needAdmin(user);
    const ids = await cmd("LRANGE", "dreps", 0, 199);
    const list = ids.length ? (await cmd("MGET", ...ids.map((x) => "drep:" + x))).map((r) => parse(r)).filter(Boolean) : [];
    return json({ reports: list });
});
route("POST", "admin/reports/([\\w-]+)", async ({ req, user, m }) => {
    needAdmin(user);
    const r = parse(await cmd("GET", "drep:" + m[1]));
    if (!r)
        throw new HttpError(404, "not_found");
    const b = await readJson(req);
    if (["open", "resolved"].includes(b.status)) {
        r.status = b.status;
        r.handledBy = user.name;
        r.handledAt = Date.now();
    }
    await cmd("SET", "drep:" + r.id, JSON.stringify(r));
    return json({ report: r });
});
route("GET", "admin/settings", async ({ user }) => {
    needAdmin(user);
    return json({ settings: await loadSettings() });
});
route("POST", "admin/settings", async ({ req, user }) => {
    needAdmin(user);
    const b = await readJson(req);
    const s = await loadSettings();
    for (const k of Object.keys(SETTINGS_DEFAULT))
        if (typeof b[k] === "boolean")
            s[k] = b[k];
    await cmd("SET", "dset", JSON.stringify(s));
    forget("settings");
    if (typeof b.lite === "boolean")
        await pushEvent({ at: Date.now(), type: "lite" });
    return json({ settings: s });
});
// General chat moderation: the latest messages, and removing one.
route("GET", "admin/chat", async ({ user }) => {
    needAdmin(user);
    const raw = await cmd("LRANGE", "dm:" + GENERAL, -100, -1);
    return json({ messages: raw.map((r) => parse(r)).filter(Boolean).reverse() });
});
route("POST", "admin/chat/([\\w-]+)/delete", async ({ user, m }) => {
    needAdmin(user);
    const raw = await cmd("LRANGE", "dm:" + GENERAL, 0, -1);
    const hit = raw.find((r) => parse(r)?.id === m[1]);
    if (!hit)
        throw new HttpError(404, "not_found");
    await cmd("LREM", "dm:" + GENERAL, 1, hit);
    await pushEvent({ at: Date.now(), type: "msgdel", conv: GENERAL, id: m[1] });
    return json({ ok: true });
});
// ------------------------------------------------------------ demo delegates
// A couple of sample people so the directory, Meet and the plenary hall are
// not empty while testing. They can't sign in, always like you back in Meet
// and always "wander" in the hall. Set DEMO_USERS=0 to leave them out.
const DEMO = [
    { id: "demo-zofia", name: "Zofia Wiśniewska", entity: "AIESEC in Poland", position: "LCP", lang: "pl", emoji: "🌷", bio: "Z Warszawy, odpowiadam za marketing. Kawa, morze i dobre rozmowy." },
    { id: "demo-luca", name: "Luca Bianchi", entity: "AIESEC in Italy", position: "MCVP", lang: "en", emoji: "☕", bio: "Talent lead from Milan. Happy to swap ideas on member experience." },
];
const demoOn = () => process.env.DEMO_USERS !== "0";
const isDemo = (id) => demoOn() && DEMO.some((d) => d.id === id);
let demoReady = null;
function ensureDemo() {
    if (!demoOn())
        return Promise.resolve();
    demoReady ??= (async () => {
        if ((await cmd("SET", "ddemo:v1", "1", "NX")) !== "OK")
            return;
        await pipe(...DEMO.map((d) => ["SET", "du:" + d.id, JSON.stringify({ ...d, email: d.id + "@demo.invalid", bioLang: d.lang, role: "delegate", demo: true, passHash: DUMMY.hash, salt: randomBytes(16).toString("hex"), createdAt: Date.now() })]), ["SADD", "dusers", ...DEMO.map((d) => d.id)]);
    })().catch((e) => {
        demoReady = null;
        console.error("[demo]", e);
    });
    return demoReady;
}
// ------------------------------------------------------------ dispatcher
// Requests per minute, counted in this server instance's memory (no storage
// call, so it adds nothing to the hot sync path). A phone in an open chat
// polls 15 times a minute and swipes at most 120; 300 is far above normal
// use. Per address the bar is higher: a venue's Wi-Fi shares one.
const USER_PER_MIN = Number(process.env.RATE_USER_MIN) || 300;
const IP_PER_MIN = Number(process.env.RATE_IP_MIN) || 1500;
const floodMap = new Map();
function flooding(key, max) {
    const now = Date.now();
    let e = floodMap.get(key);
    if (!e || now - e.at > 60000) {
        if (floodMap.size > 50000)
            floodMap.clear();
        e = { at: now, n: 0 };
        floodMap.set(key, e);
    }
    return ++e.n > max;
}
function sameOrigin(req) {
    // Browsers mark every request with where it came from; only the app's own pages may change things.
    const site = req.headers.get("sec-fetch-site");
    if (site && site !== "same-origin" && site !== "none")
        return false;
    const origin = req.headers.get("origin");
    if (!origin)
        return true;
    try {
        return new URL(origin).host === (req.headers.get("x-forwarded-host") || req.headers.get("host"));
    }
    catch {
        return false;
    }
}
export async function handle(req, segments) {
    const cors = corsFor(req, segments.join("/"));
    const res = await handleInner(req, segments, cors);
    if (cors)
        for (const [k, v] of Object.entries(cors))
            res.headers.set(k, v);
    return res;
}
async function handleInner(req, segments, cors) {
    try {
        if (req.method === "OPTIONS")
            return new Response(null, { status: cors ? 204 : 403 });
        if (req.method !== "GET" && !cors && !sameOrigin(req)) {
            secLog("bad_origin", req, { origin: req.headers.get("origin") || "", site: req.headers.get("sec-fetch-site") || "" });
            return json({ error: "bad_origin" }, 403);
        }
        const path = segments.join("/");
        for (const r of routes) {
            if (r.method !== req.method)
                continue;
            const m = path.match(r.re);
            if (!m)
                continue;
            if (!isConfigured && r.open !== true)
                return json({ error: "storage_missing" }, 503);
            if (r.open !== true)
                await ensureDemo();
            const user = r.open === true ? null : await currentUser(req);
            if (r.open !== true && !user)
                return json({ error: "unauthorized" }, 401);
            // A script hammering the API (one account, or one address without
            // an account) is cut off here, before it costs storage reads.
            if (flooding(user ? "u:" + user.id : "ip:" + clientIp(req), user ? USER_PER_MIN : IP_PER_MIN)) {
                countStat("429");
                secLog("flood", req, user ? { email: user.email } : {});
                return json({ error: "rate_limited" }, 429, { "retry-after": "30" });
            }
            // Waiting, suspended and rejected accounts can only see who they are.
            if (user && r.open !== "any" && !isActive(user))
                return json({ error: "not_approved", status: statusOf(user) }, 403);
            const res = await r.h({ req, url: new URL(req.url), user, m });
            if (res.status === 429)
                countStat("429");
            return res;
        }
        return json({ error: "not_found" }, 404);
    }
    catch (err) {
        const e = err;
        if (e instanceof HttpError || e.status) {
            if (e.status === 429)
                countStat("429");
            // Someone without organizer rights calling an organizer endpoint.
            if (e.status === 403 && e.message === "forbidden")
                secLog("forbidden", req, { path: segments.join("/").slice(0, 80) });
            return json({ error: e.message }, e.status || 500);
        }
        console.error("[delegate api]", err);
        countStat("500");
        return json({ error: "server_error" }, 500);
    }
}
export { LANGS };
