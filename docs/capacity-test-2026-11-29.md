# Capacity test, 2026-11-29

Question: how many people can the website (euroxpro27.vercel.app) and the
delegate app (app-mobile-murex.vercel.app) take at the same time, and what
happens if the leaderboard (Approvals League, `/approvals`) is published?

## Short answer

With today's code, the website served **5,000 simultaneous requests with no
errors** (about 35-40 thousand people browsing at once), and the delegate app
can technically carry **about 30,000 phones with the app open** (Upstash's
10,000 commands/s ceiling). The real limit is not capacity but **monthly plan
quotas**: on the free plans, 1,000 delegates with the app open use up
Upstash's monthly free commands in about 30 minutes, and 10,000 people on the
leaderboard use up Vercel Hobby's monthly CDN requests in about 1.5 hours.
Vercel Pro + Upstash Fixed (planned for 2027-03-18) removes both limits.

## How it was measured

1. **Live, read-only waves** (`app-mobile/scripts/capacity-wave.mjs`,
   `.github/workflows/capacity-test.yml`): 10 GitHub runners fired waves of
   simultaneous GET requests at the same wall-clock moment, 3 waves per level,
   4 s apart, at 100 / 500 / 1,000 / 2,500 / 5,000 at once. Public URLs only:
   no accounts, no writes, nothing to clean up. 7 runners started on time; 3
   were queued by GitHub and fired their share a few minutes later in one
   burst, so the top level was about 3,500 truly simultaneous plus a later
   1,500 burst. Latency includes the load on the runners themselves (500
   TLS connections at once per machine), so real users would see less.
2. **Local, logged-in usage** (`scripts/load-test.mjs`, in-memory storage,
   with a temporary per-route Redis command counter): 1,000 virtual
   delegates for 3 minutes, 10% in open chats.
3. **Probe after the test** (`.github/workflows/capacity-probe.yml`): app
   health check.

## Live results (0 errors everywhere)

| Target | At once | Requests | Errors | p50 | p95 | Cache |
|---|---|---|---|---|---|---|
| Site home | 100 | 300 | 0 | 38 ms | 271 ms | HIT |
| Site home | 1,000 | 3,000 | 0 | 99 ms | 396 ms | HIT |
| Site home | 2,500 | 7,500 | 0 | 189 ms | 647 ms | HIT |
| Site home | 5,000 | 15,000 | 0 | 376 ms | 1.29 s | HIT |
| Leaderboard page `/approvals` | 1,000 | 3,000 | 0 | 88 ms | 261 ms | HIT/STALE |
| Leaderboard page `/approvals` | 5,000 | 15,000 | 0 | 294 ms | 1.21 s | HIT/STALE |
| Leaderboard API `/api/league` | 2,500 | 7,500 | 0 | 95 ms | 475 ms | HIT |
| App leaderboard API `/api/approvals` | 2,500 | 7,500 | 0 | 106 ms | 466 ms | HIT/STALE |
| App function, no database `/api/health` | 1,000 | 3,000 | 0 | 116 ms | 245 ms | function |

Total: about 84,000 requests (about 67k on the site, 17k on the app, of
which about 5k function calls). Vercel's CDN never slowed down in a way that
points to a limit; the test machines were the limit. After the test the app's
health check was green: database round trip 9 ms, 0 server errors, 0
throttled requests.

## Leaderboard

The leaderboard is already built for crowds: the page and `/api/league` are
rebuilt at most every 30 s and everyone else gets the CDN copy, so the app
and its database see about one request per 30 s whatever the crowd size.
An open leaderboard page loads once and then polls every 60 s, so 10,000
viewers make about 170 requests/s. The test ran 2,500-5,000 at once with no
errors, several times that rate.

Cost, not capacity, is the catch: 10,000 viewers for one hour are about
10,000 page loads + 600,000 polls, so **about 0.6 million CDN requests an
hour**. Vercel Hobby includes 1 million a month for the whole account
(website and app together); after that Hobby features stop until the 30-day
period ends. On Pro this is well inside the included amount.

## Delegate app (logged in)

Measured locally per request (Redis commands = what Upstash bills):

| Route | Redis commands per request |
|---|---|
| sync (the poll every phone runs) | 5.8 |
| plenary | 4.1 |
| send message | 10.9 |
| sign-up | 14 |
| login-time loads (me, agenda, conversations) | 4-7 |

1,000 phones with the app open: about **46 syncs/s, about 300 Redis
commands/s, about 1.1 million commands and 165,000 function calls an hour**
(load mode: about 19 syncs/s, about 0.45 million commands an hour).

- Function side: 1,000 simultaneous function calls had no errors, and 1,000
  phones only make 46 calls a second, so functions are not the limit.
- Database side: Upstash caps every plan at 10,000 commands/s, which is
  about 30,000 open phones in normal mode and about 80,000 in load mode.
- Quotas (the real limit on free plans):
  - Upstash Free: 500,000 commands a month, gone in about 27 minutes with
    1,000 open phones (about 4.5 hours with 100).
  - Vercel Hobby: 1 million function calls a month, about 6 hours with
    1,000 open phones.

## Venue Wi-Fi

Hundreds of phones on the venue Wi-Fi share one public address. Login and
sign-up are limited per address: 500 logins per 15 minutes and 500 sign-ups
per hour in the app (`RATE_IP_LOGIN`, `RATE_IP_REGISTER`), plus the Vercel
Firewall rule of 300 requests per minute on `/api/auth/`. If most delegates
sign in at the venue in the same few minutes, some get "too many attempts".
Normal use after login is limited per user, not per address, so it is fine.

## Recommendations

1. Keep the 2027-03-18 plan: Vercel Pro + Upstash Fixed (10,000 commands/s,
   no per-command billing) before the congress, and also before publishing
   the leaderboard widely if a big crowd is expected before then.
2. For congress week set `RATE_IP_LOGIN` and `RATE_IP_REGISTER` to about
   3,000 and raise the Firewall rule to about 1,500 per minute, or ask
   delegates to sign in before they arrive.
3. Switch on load mode (/admin > Traffic) if more than about 10,000 phones
   are expected at once.
4. Optional, only if staying on Upstash Free longer: the sync poll could
   write presence less often (it is 1 of its 5.8 commands); not needed on
   a Fixed plan.

## Re-running

Actions > "Capacity test" > Run workflow (edit `.github/capacity/plan.json`
for URLs and levels). It costs about 85k Vercel requests per run.
