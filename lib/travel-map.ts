// ============================================================
// Places on the travel guide map (/delegate-guide#map).
// Coordinates are WGS84 and were checked against OpenStreetMap
// (Nominatim) on 3 December 2026. Only add a place whose position
// you have checked. The congress venue and hotel are added here
// once they are announced (see `pending` below).
// ============================================================

export type MapCategory = "airport" | "tram" | "stay" | "see";

export type MapPlace = {
  id: string;
  cat: MapCategory;
  lat: number;
  lng: number;
  name: string;
  info: string;
};

export const mapCategories: { id: MapCategory; label: string; color: string }[] = [
  { id: "airport", label: "Airport and shuttle", color: "#C0392B" },
  { id: "tram", label: "Tram", color: "#F7E5D0" },
  { id: "stay", label: "Where to stay", color: "#E8938C" },
  { id: "see", label: "Things to see", color: "#9FB7A3" },
];

export const mapPlaces: MapPlace[] = [
  {
    id: "ayt-t1",
    cat: "airport",
    lat: 36.91535,
    lng: 30.80182,
    name: "Airport, International Terminal 1",
    info: "Most flights from Europe land here or at Terminal 2. Our welcome desk is at arrivals on 31 March.",
  },
  {
    id: "ayt-t2",
    cat: "airport",
    lat: 36.9,
    lng: 30.80385,
    name: "Airport, International Terminal 2",
    info: "Check which terminal is on your ticket. Shuttles to the hotel leave from arrivals.",
  },
  {
    id: "ayt-dom",
    cat: "airport",
    lat: 36.91161,
    lng: 30.8019,
    name: "Airport, Domestic Terminal",
    info: "For flights from other Turkish cities, for example a connection through Istanbul.",
  },
  {
    id: "tram-airport",
    cat: "tram",
    lat: 36.91057,
    lng: 30.80318,
    name: "Airport tram stop",
    info: "AntRay tram line T1 runs from here to the city centre and the bus terminal.",
  },
  {
    id: "tram-ismetpasa",
    cat: "tram",
    lat: 36.88831,
    lng: 30.70694,
    name: "İsmetpaşa tram stop",
    info: "City centre stop, a short walk from the Clock Tower and Kaleiçi.",
  },
  {
    id: "otogar",
    cat: "tram",
    lat: 36.92438,
    lng: 30.6676,
    name: "Bus terminal (Otogar)",
    info: "Intercity buses. Tram line T1 stops here too.",
  },
  {
    id: "stay-kaleici",
    cat: "stay",
    lat: 36.8838,
    lng: 30.7058,
    name: "Kaleiçi",
    info: "Small boutique hotels in the old town. Good if you arrive early or stay longer.",
  },
  {
    id: "stay-lara",
    cat: "stay",
    lat: 36.84933,
    lng: 30.8345,
    name: "Lara",
    info: "Big beach hotels on the east side, the closest area to the airport.",
  },
  {
    id: "stay-konyaalti",
    cat: "stay",
    lat: 36.86477,
    lng: 30.64493,
    name: "Konyaaltı",
    info: "Long beach on the west side with hotels and apartments facing the mountains.",
  },
  {
    id: "hadrian",
    cat: "see",
    lat: 36.88546,
    lng: 30.70861,
    name: "Hadrian's Gate",
    info: "Roman gate from AD 130 and the way into Kaleiçi.",
  },
  {
    id: "clock-tower",
    cat: "see",
    lat: 36.88684,
    lng: 30.70585,
    name: "Clock Tower",
    info: "The meeting point everyone in Antalya knows.",
  },
  {
    id: "museum",
    cat: "see",
    lat: 36.88577,
    lng: 30.67976,
    name: "Antalya Museum",
    info: "Statues and finds from Perge and other ancient cities nearby.",
  },
  {
    id: "duden",
    cat: "see",
    lat: 36.85089,
    lng: 30.78314,
    name: "Lower Düden Waterfall",
    info: "A river that drops off the cliffs straight into the sea.",
  },
];

// Not on the map yet, shown as a note under it.
export const mapPending = "The congress venue, the official hotel and the shuttle route go on the map once they are confirmed.";
