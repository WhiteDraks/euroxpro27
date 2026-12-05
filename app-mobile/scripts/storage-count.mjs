#!/usr/bin/env node
// ============================================================
// How many storage (Upstash Redis) commands the app spends for a crowd,
// counted in-process with the in-memory store: no network, no accounts on
// the live app, nothing billed. Run it before and after a change to see
// what the change does to the Upstash quota.
//
//   node scripts/storage-count.mjs --users 300 --seconds 60
//
// One process = one warm server instance. On Vercel a crowd is spread over
// a few instances, and each one pays the shared reads once per window, so
// real numbers are a little higher than this best case.
// ============================================================
process.env.ADMIN_EMAILS ||= "count-admin@test.invalid";
process.env.TRANSLATE_MOCK = "1";
process.env.DEMO_USERS = "0";
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.KV_REST_API_URL;

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith("--")) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : true]);
    return acc;
  }, [])
);
const USERS = Number(args.users || 300);
const SECONDS = Number(args.seconds || 60);
const SYNC_MS = Number(args.sync || 3000); // faster than real phones, to fill the window
const SCREEN_MS = Number(args.screen || 15000); // each person opens a screen this often
const CHAT_MS = Number(args.chat || 2000); // someone writes in General this often

const { handle } = await import("../lib/api.js");
const { commandsSent } = await import("../lib/kv.js");

const ORIGIN = "http://localhost";
class Phone {
  cookie = "";
  async call(method, path, body) {
    const req = new Request(`${ORIGIN}/api/${path}`, {
      method,
      headers: { "content-type": "application/json", cookie: this.cookie, origin: ORIGIN, host: "localhost", "x-real-ip": "10.0.0." + (Math.random() * 200 | 0) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const res = await handle(req, path.split("?")[0].split("/"));
    const set = res.headers.get("set-cookie");
    if (set) for (const part of set.split(/,(?=\s*\w+=)/)) if (part.trim().startsWith("exs=")) this.cookie = part.trim().split(";")[0];
    return { status: res.status, data: await res.json().catch(() => ({})) };
  }
}
const PASSWORD = "count-test-password-Kq7!";
const admin = new Phone();
await admin.call("POST", "auth/register", { name: "Count Admin", email: process.env.ADMIN_EMAILS.split(",")[0], password: PASSWORD, kvkk: true, abroad: true });
const phones = [];
for (let i = 0; i < USERS; i++) {
  const p = new Phone();
  const r = await p.call("POST", "auth/register", { name: `Count ${i}`, email: `count-${i}@test.invalid`, password: PASSWORD, kvkk: true, abroad: true, lang: ["tr", "en", "pl"][i % 3] });
  if (r.status >= 400) throw new Error("register " + r.status + " " + JSON.stringify(r.data));
  phones.push(p);
}
await admin.call("POST", "admin/approve-all", {});
await admin.call("POST", "announcements", { title: "Welcome to Antalya", body: "Buses leave at 9:00 from the hotel.", countries: [] });

// Everyone opens the app once before counting starts (a warm instance).
for (const p of phones) await p.call("GET", "sync?since=" + Date.now());

const SCREENS = ["agenda", "announcements", "people", "plenary?n=6", "team", "quest", "meet/matches", "transfers"];
const perRoute = new Map();
// One call at a time, so each command is counted against the call that sent it.
let chain = Promise.resolve();
const count = (name, fn) => (chain = chain.then(() => countNow(name, fn)).catch(() => {}));
const countNow = async (name, fn) => {
  const before = commandsSent();
  const r = await fn();
  const e = perRoute.get(name) || { n: 0, cmds: 0, err: 0 };
  e.n++;
  e.cmds += commandsSent() - before;
  if (r.status >= 400) e.err++;
  perRoute.set(name, e);
};

const start = commandsSent();
const t0 = Date.now();
const end = t0 + SECONDS * 1000;
const since = new Map();
const timers = [];
phones.forEach((p, i) => {
  since.set(p, Date.now());
  const sync = async () => {
    if (Date.now() > end) return;
    await count("sync", async () => {
      const r = await p.call("GET", "sync?since=" + since.get(p));
      if (r.data?.now) since.set(p, r.data.now);
      return r;
    });
    timers.push(setTimeout(sync, SYNC_MS * (0.85 + Math.random() * 0.3)));
  };
  const screen = async () => {
    if (Date.now() > end) return;
    const s = SCREENS[(Math.random() * SCREENS.length) | 0];
    await count(s.split("?")[0], () => p.call("GET", s));
    timers.push(setTimeout(screen, SCREEN_MS * (0.5 + Math.random())));
  };
  timers.push(setTimeout(sync, Math.random() * SYNC_MS), setTimeout(screen, Math.random() * SCREEN_MS));
});
let n = 0;
const chat = setInterval(() => {
  if (Date.now() > end) return;
  const p = phones[(n++ * 7) % phones.length];
  count("message", () => p.call("POST", "conversations/general/messages", { text: `Count message ${n}` }));
}, CHAT_MS);
await new Promise((r) => setTimeout(r, SECONDS * 1000 + 1500));
clearInterval(chat);
timers.forEach(clearTimeout);

const total = commandsSent() - start;
const secs = (Date.now() - t0) / 1000;
console.log(`\n${USERS} phones, ${Math.round(secs)} s, sync every ${SYNC_MS / 1000} s, a screen every ~${SCREEN_MS / 1000} s, a General message every ${CHAT_MS / 1000} s`);
console.log(`Storage commands: ${total} in total, ${(total / secs).toFixed(1)}/s`);
console.log("\nroute              calls   cmds   cmds/call  errors");
for (const [name, e] of [...perRoute].sort((a, b) => b[1].cmds - a[1].cmds))
  console.log(`${name.padEnd(18)} ${String(e.n).padStart(6)} ${String(e.cmds).padStart(6)} ${(e.cmds / e.n).toFixed(2).padStart(10)}  ${e.err}`);
process.exit(0);
