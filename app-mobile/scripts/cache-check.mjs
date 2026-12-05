#!/usr/bin/env node
// ============================================================
// Checks that the shared copies (account, agenda, announcements) never hide
// a change: two server "instances" (the API module loaded twice) share one
// in-memory store, like two Vercel instances share Upstash. A change made
// on one must reach the other: sign-out, suspension, password change and
// blocks within ~2 s, a new announcement or agenda change at once for a
// phone that asks with ?v=.
//
//   node scripts/cache-check.mjs
// ============================================================
process.env.ADMIN_EMAILS = "check-admin@test.invalid";
process.env.TRANSLATE_MOCK = "1";
process.env.DEMO_USERS = "0";
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.KV_REST_API_URL;

const A = await import("../lib/api.js?instance=a");
const B = await import("../lib/api.js?instance=b");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failed++;
};

class Phone {
  cookie = "";
  async call(inst, method, path, body, extra = {}) {
    const req = new Request(`http://localhost/api/${path}`, {
      method,
      headers: { "content-type": "application/json", cookie: this.cookie, origin: "http://localhost", host: "localhost", ...extra },
      body: body ? JSON.stringify(body) : undefined,
    });
    const res = await inst.handle(req, path.split("?")[0].split("/"));
    for (const c of res.headers.getSetCookie?.() || []) if (c.startsWith("exs=")) this.cookie = c.split(";")[0];
    return { status: res.status, data: await res.json().catch(() => ({})) };
  }
}
const PW = "check-password-Kq7!xyz";
const admin = new Phone(), ana = new Phone(), ben = new Phone();
await admin.call(A, "POST", "auth/register", { name: "Check Admin", email: "check-admin@test.invalid", password: PW, kvkk: true, abroad: true });
await ana.call(A, "POST", "auth/register", { name: "Ana Check", email: "ana@test.invalid", password: PW, kvkk: true, abroad: true, lang: "en" });
await ben.call(A, "POST", "auth/register", { name: "Ben Check", email: "ben@test.invalid", password: PW, kvkk: true, abroad: true, lang: "en" });
await admin.call(A, "POST", "admin/approve-all", {});
const anaId = (await ana.call(A, "GET", "me")).data.user.id;
const benId = (await ben.call(A, "GET", "me")).data.user.id;

// Warm instance B's copies.
check((await ana.call(B, "GET", "sync?since=1")).status === 200, "Ana syncs on instance B");
await sleep(2100);

// Suspension on A reaches B.
await admin.call(A, "POST", "admin/users/" + anaId, { status: "suspended" });
await sleep(2100);
let r = await ana.call(B, "GET", "sync?since=1");
check(r.status === 403 && r.data.error === "not_approved", "suspended on A -> refused on B within 2 s");
await admin.call(A, "POST", "admin/users/" + anaId, { status: "active" });
await sleep(2100);
check((await ana.call(B, "GET", "sync?since=1")).status === 200, "re-activated on A -> works on B");

// Sign-out on A ends the same session on B (B still has the token in memory).
const stolen = ana.cookie;
await ana.call(A, "POST", "auth/logout");
await sleep(2100);
const thief = new Phone();
thief.cookie = stolen;
check((await thief.call(B, "GET", "me")).status === 401, "signed out on A -> old cookie refused on B");

// Password change on A signs out other devices, also on B.
await ana.call(A, "POST", "auth/login", { email: "ana@test.invalid", password: PW });
const other = new Phone();
await other.call(B, "POST", "auth/login", { email: "ana@test.invalid", password: PW });
check((await other.call(B, "GET", "me")).status === 200, "second device signed in on B");
await ana.call(A, "POST", "auth/password", { current: PW, password: PW + "2" });
await sleep(2100);
check((await other.call(B, "GET", "me")).status === 401, "password changed on A -> other device refused on B");

// Block on A hides messages on B.
await ben.call(B, "GET", "conversations/general/messages");
await ana.call(A, "POST", "conversations/general/messages", { text: "hello from Ana" });
await ben.call(A, "POST", "people/" + anaId + "/block", { block: true });
await sleep(2100);
r = await ben.call(B, "GET", "conversations/general/messages");
check(r.status === 200 && !r.data.messages.some((m) => m.from === anaId), "blocked on A -> Ana's messages hidden on B");

// Announcements: B's shared copy is not used after a new one.
check((await ben.call(B, "GET", "announcements")).data.announcements.length === 0, "no announcements yet (copy made on B)");
await admin.call(A, "POST", "announcements", { title: "Bus at nine", body: "Hotel lobby", countries: [] });
// The phone hears about it from its poll (on any instance), then asks B.
await sleep(2100);
const ev = (await ben.call(A, "GET", "sync?since=1")).data;
check(ev.announce === true, "poll reports the new announcement");
r = await ben.call(B, "GET", "announcements?v=" + ev.now);
check(r.data.announcements.some((a) => a.title === "Bus at nine"), "new announcement on A -> seen on B with ?v= at once");
r = await ben.call(B, "GET", "announcements?v=" + (Date.now() + 1e9));
check(r.status === 200, "made-up ?v= in the future is harmless");

// Country-only announcement is still filtered per person after the shared copy.
await admin.call(A, "POST", "announcements", { title: "Only Poland", body: "x", countries: ["PL"] });
await sleep(2100);
const ev2 = (await ben.call(A, "GET", "sync?since=1")).data;
r = await ben.call(B, "GET", "announcements?v=" + ev2.now);
check(!r.data.announcements.some((a) => a.title === "Only Poland"), "country-only announcement still hidden from others");

// Agenda change on A is seen on B with ?v=.
const ag = (await ben.call(B, "GET", "agenda")).data.agenda;
const sid = ag.days[0].sessions[0].id;
await admin.call(A, "PATCH", "agenda/sessions/" + sid, { location: "Hall Check" });
await sleep(2100);
const ev3 = (await ben.call(A, "GET", "sync?since=1")).data;
r = await ben.call(B, "GET", "agenda?v=" + ev3.now);
check(r.data.agenda.days[0].sessions[0].location === "Hall Check", "agenda change on A -> seen on B with ?v= at once");

// Profile change of the person themself: the app's next reads say x-fresh,
// so they see it at once on any instance; everyone within ~2 s.
await ben.call(B, "PATCH", "me", { bio: "New bio" });
check((await ben.call(A, "GET", "me", null, { "x-fresh": "1" })).data.user.bio === "New bio", "own profile change on B -> seen on A at once (x-fresh)");
await sleep(2100);
check((await ben.call(A, "GET", "me")).data.user.bio === "New bio", "own profile change on B -> A's copy dropped within 2 s");

console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
