// Tries, against a delegate app you run yourself, the 9 ways a hacker breaks
// a quickly built app (from a short video, 27 Dec 2026): minus quantities,
// reused codes, signing up as admin, faking "paid", changing ids in links,
// guessing codes, open admin/database endpoints, cross-site requests.
// It creates accounts, so never point it at the live app.
//   cd app-mobile && PORT=4517 ADMIN_EMAILS=owner@test.local node dev-server.js
//   node scripts/attack-test.mjs http://localhost:4517

const BASE = process.argv[2] || "http://localhost:4517";
if (!/^http:\/\/(localhost|127\.0\.0\.1):/.test(BASE)) { console.error("Local addresses only: this test creates accounts."); process.exit(2); }
let pass = 0, fail = 0;
const ok = (name, cond, info = "") => { cond ? pass++ : fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${info ? "  (" + info + ")" : ""}`); };
function client() {
  const jar = {};
  return async (method, path, body) => {
    const res = await fetch(BASE + path, {
      method,
      headers: { "content-type": "application/json", origin: BASE, "sec-fetch-site": "same-origin", cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ") },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const c of res.headers.getSetCookie?.() || []) { const [kv] = c.split(";"); const i = kv.indexOf("="); jar[kv.slice(0, i)] = kv.slice(i + 1); }
    let data = null; try { data = await res.json(); } catch {}
    return { status: res.status, data };
  };
}
const reg = (c, email, extra = {}) => c("POST", "/api/auth/register", { name: email.split("@")[0], email, password: "Tulip-Harbor-93-Lantern", kvkk: true, abroad: true, ...extra });

const owner = client(), hacker = client(), victim = client();
await reg(owner, "owner@test.local");

// 3. Sign up as the admin (extra fields in the sign-up form)
const h = await reg(hacker, "hacker@test.local", { role: "admin", status: "active", approvedBy: "me" });
ok("sign-up ignores role/status sent by the browser", h.data?.user?.role !== "admin" && h.data?.user?.status !== "active", `role=${h.data?.user?.role} status=${h.data?.user?.status}`);
const p = await hacker("PATCH", "/api/me", { role: "admin", status: "active", name: "Hacker" });
ok("profile edit can't change role", p.data?.user?.role !== "admin", `role=${p.data?.user?.role}`);
const pend = await hacker("GET", "/api/store");
ok("waiting account can't use the app", pend.status === 403, String(pend.status));

await reg(victim, "victim@test.local");
const users = (await owner("GET", "/api/admin/users")).data.users;
for (const u of users.filter((x) => x.status === "pending")) await owner("POST", `/api/admin/users/${u.id}`, { status: "active" });
const hid = users.find((u) => u.email === "hacker@test.local").id, vid = users.find((u) => u.email === "victim@test.local").id;

// 9. Database / admin endpoints wide open
for (const path of ["/api/admin/users", "/api/admin/export", "/api/store/export", "/api/quest/claims", "/api/admin/security"]) {
  const r = await hacker("GET", path);
  ok(`delegate refused on ${path}`, r.status === 403, String(r.status));
}
const anon = client();
ok("no-account request refused on /api/people", (await anon("GET", "/api/people")).status === 401);
const price = await hacker("POST", "/api/store/products/hoodie-navy", { price: 0 });
ok("delegate can't set a price", price.status === 403, String(price.status));

// 1. Order minus one hoodie / price from the browser
const neg = await hacker("POST", "/api/store/reserve", { items: [{ id: "hoodie-navy", qty: -1, size: "M", color: "Black", price: 0 }] });
const it = neg.data?.reservation?.items?.[0];
ok("negative quantity never goes below 1", !it || it.qty >= 1, it ? `qty=${it.qty}` : String(neg.status));
ok("price comes from the server, not the browser", !it || it.price === 45, it ? `price=${it.price}` : "");
ok("total is never negative or zero", !neg.data?.reservation || neg.data.reservation.total > 0, `total=${neg.data?.reservation?.total}`);
const big = await hacker("POST", "/api/store/reserve", { items: [{ id: "hoodie-navy", qty: 1e9, size: "M", color: "Black" }] });
ok("huge quantity capped", big.data?.reservation?.items?.[0]?.qty <= 10, `qty=${big.data?.reservation?.items?.[0]?.qty}`);
for (const qty of [-1, 0, 1.5e3, "abc", null]) {
  const w = await anon("POST", "/api/merch/order", { name: "Web Buyer", email: "web@test.local", consent: true, elapsed: 5000, items: [{ id: "tote-bag", qty, color: "Black" }] });
  ok(`website order refuses qty=${JSON.stringify(qty)}`, w.status === 400, `${w.status} ${w.data?.error}`);
}

// 4. Fake "he paid" / mark own order handed over
const resId = neg.data?.reservation?.id;
const fake = await hacker("POST", `/api/store/reservations/${resId}`, { status: "collected" });
ok("delegate can't mark own order paid/collected", fake.status === 400, String(fake.status));

// 6. Change the number in the link: someone else's order / chat / request
const vres = await victim("POST", "/api/store/reserve", { items: [{ id: "pin-set", qty: 2 }] });
const idorRes = await hacker("POST", `/api/store/reservations/${vres.data.reservation.id}`, { status: "cancelled" });
ok("can't cancel someone else's order", idorRes.status === 404, String(idorRes.status));
const mine = (await hacker("GET", "/api/store")).data.reservations;
ok("store list shows only own orders", mine.every((r) => r.uid === hid), `${mine.length} orders`);
const dm = "dm:" + [vid, users.find((u) => u.email === "owner@test.local").id].sort().join(":");
ok("can't read a chat between two other people", (await hacker("GET", `/api/conversations/${encodeURIComponent(dm)}/messages`)).status === 404);
ok("can't write into it", (await hacker("POST", `/api/conversations/${encodeURIComponent(dm)}/messages`, { text: "hi" })).status === 404);
const vq = await victim("POST", "/api/requests", { text: "My private request" });
const hq = (await hacker("GET", "/api/requests")).data.requests;
ok("can't see someone else's request", !hq.some((q) => q.id === vq.data.request.id));
ok("can't answer/close a request", (await hacker("POST", `/api/requests/${vq.data.request.id}`, { status: "done" })).status === 403);

// 2. Use the coupon a hundred times (quest rewards / station codes)
const quest = (await owner("GET", "/api/quest")).data;
const code = quest.stations[0].code;
const first = await hacker("POST", "/api/quest/checkin", { code });
const again = await Promise.all(Array.from({ length: 10 }, () => hacker("POST", "/api/quest/checkin", { code })));
const after = (await hacker("GET", "/api/quest")).data;
ok("same station code counts once", after.points === quest.stations[0].pts, `points=${after.points} first=${first.status} again=${again.map((r) => r.data?.fresh).join(",")}`);
// earn enough for the 100-point reward
for (const s of quest.stations.slice(1, 4)) await hacker("POST", "/api/quest/checkin", { code: s.code });
const claims = await Promise.all(Array.from({ length: 10 }, () => hacker("POST", "/api/quest/claim", { rewardId: "rw1" })));
const won = claims.filter((r) => r.status === 200).length;
const bal = (await hacker("GET", "/api/quest")).data;
ok("reward claimed once even with 10 parallel tries", won === 1, `won=${won} balance=${bal.balance}`);
ok("balance never negative", bal.balance >= 0);

// 8. Guess the login code
let waited = false;
for (let i = 0; i < 8; i++) {
  const r = await anon("POST", "/api/auth/login", { email: "victim@test.local", password: "guess" + i });
  if (r.status === 429 && r.data?.error === "login_wait") { waited = true; break; }
}
ok("password guessing slowed down after a few tries", waited);
const reset = await anon("POST", "/api/auth/reset", { token: "A".repeat(43), password: "Another-long-pass-1" });
ok("guessed reset link refused", reset.status === 400, String(reset.status));
const scan = await hacker("POST", "/api/contacts/scan", { token: "AAAAAAAAAAAA" });
ok("guessed QR card code refused", scan.status === 404, String(scan.status));

// cross-site request (someone else's page posting for you)
const cs = await fetch(BASE + "/api/auth/logout-all", { method: "POST", headers: { origin: "https://evil.example", "sec-fetch-site": "cross-site" } });
ok("cross-site POST refused", cs.status === 403, String(cs.status));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
