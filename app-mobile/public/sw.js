// EUROXPRO'27 app — offline support.
// The app shell is saved on install so the app opens without internet.
// Bump VERSION with every release so installed apps pick up the new files
// (fetched past the browser's HTTP cache).
// API calls always go to the network; map tiles are kept in a small cache.
const VERSION = "v56";
const SHELL = `app-shell-${VERSION}`;
const TILES = `app-tiles-${VERSION}`;
const MAX_TILES = 300;

const SHELL_FILES = [
  "/",
  "/index.html",
  "/app.css",
  "/app.js",
  "/admin.js",
  "/secure.js",
  "/card.js",
  "/transfer.js",
  "/roster.js",
  "/plenary3d.js",
  "/avatar.js",
  "/admin.css",
  "/i18n.js",
  "/places.js",
  "/countries.js",
  "/kvkk.js",
  "/world-shapes.js",
  "/theme-init.js",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/brand/logo-on-dark.webp",
  "/brand/logo-on-light.webp",
  "/brand/grain.webp",
  "/brand/mark-x.webp",
  "/brand/cc-delight-on-dark.webp",
  "/fonts/montserrat-latin.woff2",
  "/fonts/montserrat-latin-ext.woff2",
  "/fonts/headline-latin.woff2",
  "/fonts/headline-latin-ext.woff2",
  "/vendor/leaflet/leaflet.js",
  "/vendor/leaflet/leaflet.css",
  "/vendor/qr/qrcode.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("app-") && ![SHELL, TILES].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function trimTiles() {
  const c = await caches.open(TILES);
  const keys = await c.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_TILES))) await c.delete(k);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.hostname === "server.arcgisonline.com") {
    e.respondWith(
      caches.open(TILES).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok || res.type === "opaque") {
          c.put(req, res.clone());
          trimTiles();
        }
        return res;
      })
    );
    return;
  }

  if (url.origin !== location.origin || url.pathname.startsWith("/api/")) return;

  // Pages: always the app shell (client-side routing). The saved copy opens
  // at once, so the app starts instantly on crowded venue Wi-Fi; a fresh
  // copy is fetched in the background for next time. Each release bumps
  // VERSION, which saves a new shell on install.
  if (req.mode === "navigate") {
    e.respondWith(
      caches.open(SHELL).then(async (c) => {
        const hit = await c.match("/index.html");
        const fresh = fetch(req)
          .then((res) => {
            if (res.ok) c.put("/index.html", res.clone());
            return res;
          })
          .catch(() => hit);
        if (hit) {
          e.waitUntil(fresh.catch(() => {}));
          return hit;
        }
        return fresh;
      })
    );
    return;
  }

  // Static files: serve saved copy at once, refresh it in the background.
  e.respondWith(
    caches.open(SHELL).then(async (c) => {
      const hit = await c.match(req);
      const fresh = fetch(req)
        .then((res) => {
          if (res.ok) c.put(req, res.clone());
          return res;
        })
        .catch(() => hit);
      return hit || fresh;
    })
  );
});

// ------------------------------------------------------------ push notifications
// The server sends {title, body, url, tag}; tapping opens that page.
self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = { body: e.data ? e.data.text() : "" };
  }
  e.waitUntil(
    self.registration.showNotification(d.title || "EUROXPRO'27", {
      body: d.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: d.tag || undefined,
      renotify: Boolean(d.tag),
      data: { url: d.url || "/home" },
    })
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/home", self.location.origin).href;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (new URL(c.url).origin === self.location.origin && "focus" in c) {
          c.postMessage({ type: "open", url });
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
