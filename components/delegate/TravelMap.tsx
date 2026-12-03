"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Navigation, X } from "lucide-react";
import { mapCategories, mapPending, mapPlaces, type MapCategory, type MapPlace } from "@/lib/travel-map";
import { cn } from "@/lib/utils";

// ============================================================
// Interactive Antalya map for the travel guide. Leaflet (~150 KB,
// served from /vendor/leaflet) and the map tiles are only fetched
// when the map scrolls near the screen, so the page itself loads
// as fast as before. Tiles: Esri's dark grey canvas (no key needed),
// the same basemap the delegate app uses.
// ============================================================

/* eslint-disable @typescript-eslint/no-explicit-any */
type Leaflet = any;

const TILE_URL = (layer: string) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_${layer}/MapServer/tile/{z}/{y}/{x}`;
const TILE_ATTR =
  'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';

const colorOf = (cat: MapCategory) => mapCategories.find((c) => c.id === cat)!.color;

let leafletPromise: Promise<Leaflet> | null = null;
function loadLeaflet(): Promise<Leaflet> {
  const w = window as unknown as { L?: Leaflet };
  if (w.L) return Promise.resolve(w.L);
  if (leafletPromise) return leafletPromise;
  leafletPromise = new Promise((resolve, reject) => {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "/vendor/leaflet/leaflet.css";
    document.head.appendChild(css);
    const s = document.createElement("script");
    s.src = "/vendor/leaflet/leaflet.js";
    s.async = true;
    s.onload = () => (w.L ? resolve(w.L) : reject(new Error("Leaflet missing")));
    s.onerror = () => {
      leafletPromise = null;
      reject(new Error("Leaflet failed to load"));
    };
    document.head.appendChild(s);
  });
  return leafletPromise;
}

const directionsUrl = (p: MapPlace) =>
  `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;

export function TravelMap() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet>(null);
  const markersRef = useRef<Record<string, Leaflet>>({});
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<MapCategory | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const visible = mapPlaces.filter((p) => filter === "all" || p.cat === filter);
  const selected = mapPlaces.find((p) => p.id === selectedId) ?? null;

  // Start loading only when the map is about to scroll into view.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    let cancelled = false;
    const start = () => {
      loadLeaflet().then(
        (L) => {
          if (cancelled || !mapEl.current || mapRef.current) return;
          const map = L.map(mapEl.current, {
            zoomControl: true,
            scrollWheelZoom: false, // the page keeps scrolling; use +/− or pinch
            attributionControl: true,
          });
          L.tileLayer(TILE_URL("Base"), { maxZoom: 18, maxNativeZoom: 16, attribution: TILE_ATTR }).addTo(map);
          L.tileLayer(TILE_URL("Reference"), { maxZoom: 18, maxNativeZoom: 16 }).addTo(map);
          for (const p of mapPlaces) {
            const m = L.marker([p.lat, p.lng], {
              icon: L.divIcon({
                className: "xmap-pin",
                html: `<span style="--pin:${colorOf(p.cat)}"></span>`,
                iconSize: [28, 28],
                iconAnchor: [14, 14],
              }),
              title: p.name,
              alt: p.name,
              keyboard: true,
              riseOnHover: true,
            });
            m.on("click", () => setSelectedId(p.id));
            m.addTo(map);
            markersRef.current[p.id] = m;
          }
          map.fitBounds(L.latLngBounds(mapPlaces.map((p) => [p.lat, p.lng])), { padding: [24, 24] });
          mapRef.current = map;
          setReady(true);
        },
        () => !cancelled && setFailed(true)
      );
    };
    if (!("IntersectionObserver" in window)) {
      start();
      return () => {
        cancelled = true;
      };
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          start();
        }
      },
      { rootMargin: "400px 0px" }
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markersRef.current = {};
      }
    };
  }, []);

  // Show only the markers of the chosen category and frame them.
  useEffect(() => {
    const map = mapRef.current;
    const L = (window as unknown as { L?: Leaflet }).L;
    if (!ready || !map || !L) return;
    const shown = mapPlaces.filter((p) => filter === "all" || p.cat === filter);
    for (const p of mapPlaces) {
      const m = markersRef.current[p.id];
      const on = shown.includes(p);
      if (on && !map.hasLayer(m)) m.addTo(map);
      if (!on && map.hasLayer(m)) m.remove();
    }
    map.flyToBounds(L.latLngBounds(shown.map((p) => [p.lat, p.lng])), { padding: [40, 40], maxZoom: 15, duration: 0.6 });
  }, [filter, ready]);

  // Highlight and move to the chosen place.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    for (const [id, m] of Object.entries(markersRef.current)) {
      m.getElement()?.classList.toggle("is-on", id === selectedId);
    }
    if (selected) map.flyTo([selected.lat, selected.lng], Math.max(map.getZoom(), 14), { duration: 0.6 });
  }, [selectedId, selected, ready]);

  const choose = (p: MapPlace) => {
    setSelectedId(p.id);
    if (window.matchMedia("(max-width: 1023px)").matches) {
      // Jump straight to the map (the site's smooth-scroll layer ignores
      // smooth scrollIntoView on some phones).
      const el = wrapRef.current;
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80 });
    }
  };

  return (
    <div>
      {/* Category filters */}
      <div role="group" aria-label="Show on the map" className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap [scrollbar-width:none]">
        {[{ id: "all" as const, label: "Everything", color: "#FBFAF4" }, ...mapCategories].map((c) => {
          const on = filter === c.id;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setFilter(c.id);
                const cur = mapPlaces.find((p) => p.id === selectedId);
                if (cur && c.id !== "all" && cur.cat !== c.id) setSelectedId(null);
              }}
              className={cn(
                "flex-shrink-0 inline-flex items-center gap-2 min-h-11 rounded-full border-2 px-4 text-[15px] font-semibold transition-colors",
                on
                  ? "bg-[#F7E5D0] text-[#0C0C0C] border-[#F7E5D0]"
                  : "border-[#F7E5D0]/30 text-[#F7E5D0] hover:border-[#F7E5D0]/70"
              )}
            >
              {c.id !== "all" && (
                <span aria-hidden="true" className="h-3 w-3 rounded-full border border-[#0C0C0C]/40" style={{ background: c.color }} />
              )}
              {c.label}
            </button>
          );
        })}
      </div>

      <div className="mt-5 grid lg:grid-cols-[minmax(0,1fr)_340px] gap-5">
        <div ref={wrapRef} className="scroll-mt-24 relative">
          <div
            ref={mapEl}
            role="region"
            aria-label="Map of Antalya"
            className="xmap h-[420px] sm:h-[520px] lg:h-[600px] w-full rounded-2xl border-2 border-[#F7E5D0]/25 bg-[#1A1416] overflow-hidden"
          />
          {!ready && (
            <div className="absolute inset-0 grid place-items-center rounded-2xl text-[#BCAF9F] text-[15px] pointer-events-none">
              {failed ? "The map couldn't load. Check your connection." : "Loading map…"}
            </div>
          )}

          {/* Info card for the chosen place */}
          {selected && (
            <div className="relative mt-3 sm:mt-0 sm:absolute sm:left-4 sm:right-auto sm:bottom-4 sm:w-[360px] z-[500] rounded-2xl border-2 border-[#0C0C0C] bg-[#F7E5D0] text-[#0C0C0C] p-4 shadow-[4px_4px_0_#0C0C0C]">
              <div className="flex items-start gap-3">
                <span aria-hidden="true" className="mt-1.5 h-3 w-3 flex-shrink-0 rounded-full border border-[#0C0C0C]/50" style={{ background: colorOf(selected.cat) }} />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-[#720000]">{mapCategories.find((c) => c.id === selected.cat)!.label}</p>
                  <h3 className="text-xl leading-tight mt-0.5">{selected.name}</h3>
                  <p className="mt-1.5 text-[15px] leading-snug text-[#3A2E2A]">{selected.info}</p>
                  <a
                    href={directionsUrl(selected)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 min-h-11 rounded-full bg-[#720000] px-4 text-[15px] font-semibold text-[#FBFAF4] hover:bg-[#5A0000]"
                  >
                    <Navigation size={16} aria-hidden="true" /> Directions
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Close"
                  className="-mr-1 -mt-1 grid h-11 w-11 flex-shrink-0 place-items-center rounded-full hover:bg-[#0C0C0C]/10"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* The same places as a list: works without the map too. */}
        <ul aria-label="Places" data-lenis-prevent className="lg:max-h-[600px] lg:overflow-y-auto border-t border-[#F7E5D0]/20">
          {visible.map((p) => (
            <li key={p.id} className="border-b border-[#F7E5D0]/20">
              <button
                type="button"
                onClick={() => choose(p)}
                aria-current={p.id === selectedId ? "true" : undefined}
                className={cn(
                  "w-full min-h-14 flex items-center gap-3 px-2 py-3 text-left transition-colors",
                  p.id === selectedId ? "bg-[#F7E5D0]/10" : "hover:bg-[#F7E5D0]/5"
                )}
              >
                <span aria-hidden="true" className="h-3 w-3 flex-shrink-0 rounded-full" style={{ background: colorOf(p.cat) }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-semibold text-[#FBFAF4]">{p.name}</span>
                  <span className="block text-[14px] text-[#BCAF9F]">{mapCategories.find((c) => c.id === p.cat)!.label}</span>
                </span>
                <MapPin size={18} aria-hidden="true" className="flex-shrink-0 text-[#E8938C]" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-4 text-[15px] text-[#BCAF9F]">{mapPending}</p>
    </div>
  );
}
