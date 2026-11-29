#!/usr/bin/env node
// ============================================================
// Capacity test: "how many people can hit this at the same moment?"
// Fires waves of simultaneous requests at public, read-only URLs of the
// website and the delegate app (no accounts, no writes, no test data), at
// rising levels (e.g. 100 -> 5000 at once). Meant to run on several GitHub
// runners in parallel: each shard fires its share of every wave at the same
// wall-clock moment, and the summary job merges the shards.
//
//   node scripts/capacity-wave.mjs --plan plan.json --shard 0 --shards 10 \
//     --start <epoch ms> --out shard-0.json
//   node scripts/capacity-wave.mjs --merge dir/        (prints the table)
//
// plan.json: { "gapMs": 4000, "waves": 3, "targets": [
//   { "name": "site home", "url": "https://...", "levels": [100, 500] } ] }
// ============================================================
import fs from "fs";
import path from "path";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith("--")) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : true]);
    return acc;
  }, [])
);

const pct = (sorted, p) => (sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]) : 0);
const sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));

// ------------------------------------------------------------ merge mode
if (args.merge) {
  const dir = String(args.merge);
  const files = fs.readdirSync(dir, { recursive: true }).filter((f) => String(f).endsWith(".json")).map((f) => path.join(dir, String(f)));
  const all = new Map();
  for (const f of files) {
    for (const r of JSON.parse(fs.readFileSync(f, "utf8"))) {
      const k = r.target + "|" + r.level;
      let a = all.get(k);
      if (!a) all.set(k, (a = { target: r.target, level: r.level, ms: [], ttfb: [], codes: {}, cache: {}, bytes: 0, n: 0, waveMs: [] }));
      a.ms.push(...r.ms);
      a.ttfb.push(...r.ttfb);
      for (const [c, n] of Object.entries(r.codes)) a.codes[c] = (a.codes[c] || 0) + n;
      for (const [c, n] of Object.entries(r.cache)) a.cache[c] = (a.cache[c] || 0) + n;
      a.bytes += r.bytes;
      a.n += r.n;
      a.waveMs.push(...r.waveMs);
    }
  }
  const rows = [...all.values()].sort((x, y) => (x.target === y.target ? x.level - y.level : 0));
  const out = [];
  out.push("target | at once | requests | errors | p50 ms | p95 ms | p99 ms | max ms | slowest wave ms | status | cache");
  for (const a of rows) {
    a.ms.sort((x, y) => x - y);
    const err = Object.entries(a.codes).filter(([c]) => Number(c) >= 400 || c === "0").reduce((s, [, n]) => s + n, 0);
    out.push(
      [a.target, a.level, a.n, `${err} (${((100 * err) / a.n).toFixed(2)}%)`, pct(a.ms, 50), pct(a.ms, 95), pct(a.ms, 99), Math.round(a.ms.at(-1) || 0), Math.round(Math.max(...a.waveMs)), JSON.stringify(a.codes), JSON.stringify(a.cache)].join(" | ")
    );
  }
  const avgBytes = rows.length ? rows.map((a) => `${a.target}: ${Math.round(a.bytes / Math.max(1, a.n) / 1024)} KB`).filter((v, i, s) => s.indexOf(v) === i) : [];
  out.push("", "average response size (compressed on the wire is smaller): " + [...new Set(avgBytes)].join(", "));
  console.log(out.join("\n"));
  if (args.summary) fs.writeFileSync(String(args.summary), "```\n" + out.join("\n") + "\n```\n");
  process.exit(0);
}

// ------------------------------------------------------------ fire mode
const plan = JSON.parse(fs.readFileSync(String(args.plan), "utf8"));
const SHARD = Number(args.shard || 0);
const SHARDS = Number(args.shards || 1);
const START = Number(args.start || Date.now() + 5000);
const GAP = Number(plan.gapMs || 4000);
const WAVES = Number(plan.waves || 3);
const LEVEL_PAUSE = Number(plan.levelPauseMs || 6000);
const results = [];

async function one(url) {
  const t0 = performance.now();
  let status = 0, ttfb = 0, bytes = 0, cache = "-";
  try {
    const res = await fetch(url, {
      headers: { "user-agent": "euroxpro-capacity-test/1.0", "accept-encoding": "gzip, br" },
      signal: AbortSignal.timeout(20000),
    });
    ttfb = performance.now() - t0;
    status = res.status;
    cache = res.headers.get("x-vercel-cache") || "-";
    bytes = (await res.arrayBuffer()).byteLength;
  } catch {
    status = 0;
  }
  return { ms: performance.now() - t0, ttfb, status, bytes, cache };
}

let t = START;
console.log(`shard ${SHARD}/${SHARDS}, starts in ${Math.round((START - Date.now()) / 1000)} s`);
for (const target of plan.targets) {
  for (const level of target.levels) {
    // This shard's share of the wave.
    const mine = Math.floor(level / SHARDS) + (SHARD < level % SHARDS ? 1 : 0);
    const r = { target: target.name, level, n: 0, ms: [], ttfb: [], codes: {}, cache: {}, bytes: 0, waveMs: [] };
    for (let w = 0; w < WAVES; w++) {
      await sleep(t - Date.now());
      t += GAP;
      if (!mine) continue;
      const w0 = performance.now();
      // Same URL for everyone, as with real visitors (no cache busting).
      const res = await Promise.all(Array.from({ length: mine }, () => one(target.url)));
      r.waveMs.push(performance.now() - w0);
      for (const x of res) {
        r.n++;
        r.ms.push(Math.round(x.ms));
        r.ttfb.push(Math.round(x.ttfb));
        r.codes[x.status] = (r.codes[x.status] || 0) + 1;
        r.cache[x.cache] = (r.cache[x.cache] || 0) + 1;
        r.bytes += x.bytes;
      }
    }
    t += LEVEL_PAUSE;
    results.push(r);
    const s = [...r.ms].sort((a, b) => a - b);
    console.log(`${target.name} @${level}: ${r.n} req, p50 ${pct(s, 50)} ms, p95 ${pct(s, 95)} ms, codes ${JSON.stringify(r.codes)}`);
  }
}
fs.writeFileSync(String(args.out || `shard-${SHARD}.json`), JSON.stringify(results));
