// ============================================================
// Delegate roster: the organizers' official list of who is coming,
// brought in from outside the app (a registration form, Excel, Google
// Sheets or another system) and matched to app accounts by e-mail.
//
// This file only parses and cleans; storage and routes are in api.js.
// No packages: a small CSV reader that copes with what Excel, Google
// Sheets and Numbers produce (quotes, tabs, semicolons, a BOM).
//
// KVKK: only what the congress needs to run is kept. Passport numbers,
// health, allergies, diet and religion are special-category or
// unnecessary data and are never read, even if the file has them.
// ============================================================
import { COUNTRIES, countryOf } from "../public/countries.js";

export const ROSTER_MAX = 5000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const FLIGHT_RE = /^[A-Z0-9]{2,3} ?\d{1,4}[A-Z]?$/;
const POSITIONS = ["MCPc", "MCPe", "MCVP", "LCP", "LCVP", "Other"];

// The fields a roster entry can have, in export order.
export const FIELDS = ["email", "name", "entity", "country", "position", "phone", "arrivalFlight", "arrivalAt", "departureFlight", "departureAt", "hotel", "room", "bus", "ref", "note"];

// Column titles people actually use (TR / EN / PL), folded to bare letters.
const ALIASES = {
    email: ["email", "eposta", "mail", "emailaddress", "epostaadresi", "mailadresi", "adresemail"],
    name: ["name", "fullname", "adsoyad", "adisoyadi", "isimsoyisim", "isim", "imieinazwisko", "delegate", "delege", "participant", "katilimci"],
    first: ["firstname", "givenname", "ad", "adi", "imie"],
    last: ["lastname", "surname", "familyname", "soyad", "soyadi", "nazwisko"],
    entity: ["lc", "entity", "committee", "homelc", "localcommittee", "homeentity", "komite", "sube", "yerelkomite", "lcadi"],
    country: ["country", "ulke", "mc", "membercommittee", "homecountry", "kraj", "nationality", "uyruk"],
    position: ["position", "pozisyon", "role", "rol", "gorev", "stanowisko", "delegatetype"],
    phone: ["phone", "telefon", "mobile", "gsm", "phonenumber", "telefonnumarasi", "whatsapp", "cep"],
    arrivalFlight: ["arrivalflight", "flight", "flightno", "flightnumber", "inboundflight", "gelisucusu", "ucus", "ucusno", "gelisucusno", "lotprzylotu"],
    arrivalAt: ["arrival", "arrivaltime", "arrivaldatetime", "landing", "landingtime", "gelis", "gelissaati", "gelistarihi", "inis", "inissaati", "przylot"],
    arrivalDate: ["arrivaldate", "landingdate"],
    arrivalTime: ["arrivalhour", "landinghour", "gelissaat"],
    departureFlight: ["departureflight", "returnflight", "outboundflight", "donusucusu", "donusucusno", "lotpowrotny"],
    departureAt: ["departure", "departuretime", "departuredatetime", "return", "donus", "donussaati", "donustarihi", "wylot"],
    hotel: ["hotel", "otel", "accommodation", "konaklama", "hotelname"],
    room: ["room", "oda", "roomno", "roomnumber", "odano", "odanumarasi", "pokoj"],
    bus: ["bus", "otobus", "transfer", "transferbus", "autobus", "shuttle"],
    ref: ["id", "ref", "delegateid", "registrationid", "regid", "kayitno", "kayitid", "ticket", "ticketid"],
    note: ["note", "notes", "not", "notlar", "aciklama", "uwagi", "comment", "comments"],
};
// Columns that must never be stored, whatever the file has.
// Long words match anywhere in the title, short ones only as the whole title.
const NEVER = ["passport", "pasaport", "paszport", "tckn", "tckimlik", "kimlik", "idnumber", "nationalid", "pesel", "health", "saglik", "allergy", "alerji", "diet", "diyet", "religion", "medical", "medication", "disability", "engelli", "blood", "birth", "dogum", "gender", "cinsiyet", "emergency"];
const NEVER_EXACT = ["din", "kan", "dob", "ilac", "acil", "acildurum", "kangrubu"];

export const fold = (s) => String(s ?? "").replace(/İ/g, "i").toLowerCase().replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "");
const key = (s) => fold(s).replace(/[^a-z0-9]/g, "");
const clean = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

// RFC 4180-ish: quoted cells may hold the separator, quotes ("") and line breaks.
export function parseCsv(text) {
    const src = String(text || "").replace(/^﻿/, "");
    const first = src.split(/\r?\n/, 1)[0] || "";
    const count = (c) => first.split(c).length - 1;
    const sep = count("\t") ? "\t" : count(";") > count(",") ? ";" : ",";
    const rows = [];
    let row = [], cell = "", q = false;
    for (let i = 0; i < src.length; i++) {
        const c = src[i];
        if (q) {
            if (c === '"' && src[i + 1] === '"') {
                cell += '"';
                i++;
            }
            else if (c === '"')
                q = false;
            else
                cell += c;
        }
        else if (c === '"' && cell === "")
            q = true;
        else if (c === sep) {
            row.push(cell);
            cell = "";
        }
        else if (c === "\n" || c === "\r") {
            if (c === "\r" && src[i + 1] === "\n")
                i++;
            row.push(cell);
            rows.push(row);
            row = [];
            cell = "";
        }
        else
            cell += c;
    }
    if (cell !== "" || row.length) {
        row.push(cell);
        rows.push(row);
    }
    return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

// Which field each column holds. Unknown and forbidden columns are skipped
// and reported, so the organizer sees what was left out and why.
export function mapHeader(header) {
    const map = [];
    const ignored = [];
    const blocked = [];
    const taken = new Set();
    for (const [i, title] of header.entries()) {
        const k = key(title);
        if (!k)
            continue;
        if (NEVER.some((n) => k.includes(n)) || NEVER_EXACT.includes(k)) {
            blocked.push(clean(title, 40));
            continue;
        }
        let field = Object.keys(ALIASES).find((f) => ALIASES[f].includes(k));
        // Looser match: "Arrival flight number", "E-mail adresi" ...
        if (!field)
            field = Object.keys(ALIASES).find((f) => ALIASES[f].some((a) => a.length >= 4 && k.startsWith(a)));
        if (!field || taken.has(field)) {
            ignored.push(clean(title, 40));
            continue;
        }
        taken.add(field);
        map.push({ i, field });
    }
    return { map, ignored, blocked, fields: [...taken] };
}

// "2027-03-29 14:30", "2027-03-29T14:30", "29.03.2027 14:30", "29/03/2027 14:30"
// -> "2027-03-29T14:30" (Türkiye time, as everywhere in the app).
export function parseWhen(v, timeOnly = "") {
    const s = clean(v, 40);
    if (!s)
        return "";
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2})[:.](\d{2}))?/.exec(s);
    let y, mo, d, hh, mm;
    if (m)
        [, y, mo, d, hh, mm] = m;
    else if ((m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:[ T,]+(\d{1,2})[:.](\d{2}))?/.exec(s)))
        [, d, mo, y, hh, mm] = m;
    else
        return "";
    const t = /^(\d{1,2})[:.](\d{2})/.exec(clean(timeOnly, 10));
    if (!hh && t)
        [, hh, mm] = t;
    const p = (n) => String(n).padStart(2, "0");
    if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31 || (hh && (+hh > 23 || +mm > 59)))
        return "";
    return `${y}-${p(mo)}-${p(d)}T${hh ? `${p(hh)}:${mm}` : "00:00"}`;
}

const flightNo = (v) => {
    const n = clean(v, 12).toUpperCase().replace(/\s+/g, " ");
    return FLIGHT_RE.test(n) ? n : "";
};
const codeOf = (v) => {
    const s = clean(v, 60);
    if (/^[A-Za-z]{2}$/.test(s) && COUNTRIES.some((c) => c.code === s.toUpperCase()))
        return s.toUpperCase();
    return countryOf(s)?.code || "";
};
const positionOf = (v) => {
    const s = clean(v, 30);
    if (!s)
        return "";
    return POSITIONS.find((p) => p.toLowerCase() === s.toLowerCase()) || "Other";
};

// One entry from loose input (a CSV row turned into an object, or JSON from
// the integration API). Returns { entry } or { error }.
export function cleanEntry(src) {
    const email = clean(src.email, 120).toLowerCase();
    if (!EMAIL_RE.test(email))
        return { error: "email_invalid" };
    const name = clean(src.name || [src.first, src.last].filter(Boolean).join(" "), 60);
    const arrivalAt = parseWhen(src.arrivalAt || src.arrivalDate, src.arrivalTime);
    const e = {
        email,
        name,
        entity: clean(src.entity, 60),
        country: codeOf(src.country) || codeOf(src.entity),
        position: positionOf(src.position),
        phone: /^\+?[0-9 ()-]{5,24}$/.test(clean(src.phone, 24)) ? clean(src.phone, 24) : "",
        arrivalFlight: flightNo(src.arrivalFlight),
        arrivalAt,
        departureFlight: flightNo(src.departureFlight),
        departureAt: parseWhen(src.departureAt),
        hotel: clean(src.hotel, 80),
        room: clean(src.room, 20),
        bus: clean(src.bus, 40),
        ref: clean(src.ref, 40),
        note: clean(src.note, 200),
    };
    for (const k of Object.keys(e))
        if (e[k] === "")
            delete e[k];
    return { entry: e };
}

// Pasted or uploaded text -> entries, plus what the organizer should know.
export function parseRoster(text) {
    const rows = parseCsv(text).slice(0, ROSTER_MAX + 1);
    if (rows.length < 2)
        return { error: "no_rows" };
    const head = mapHeader(rows[0]);
    if (!head.fields.includes("email"))
        return { error: "no_email_column", ignored: head.ignored, blocked: head.blocked };
    const entries = new Map();
    const problems = [];
    rows.slice(1).forEach((r, n) => {
        const obj = {};
        for (const { i, field } of head.map)
            obj[field] = r[i] ?? "";
        const { entry, error } = cleanEntry(obj);
        if (error) {
            problems.push({ line: n + 2, error, value: clean(obj.email, 60) });
            return;
        }
        if (entries.has(entry.email))
            problems.push({ line: n + 2, error: "duplicate", value: entry.email });
        entries.set(entry.email, { ...entries.get(entry.email), ...entry });
    });
    return { entries: [...entries.values()], problems, fields: [...new Set(head.fields.map((f) => ({ first: "name", last: "name", arrivalDate: "arrivalAt", arrivalTime: "arrivalAt" })[f] || f))], ignored: head.ignored, blocked: head.blocked, rows: rows.length - 1 };
}

// Spreadsheet-safe CSV (a cell starting with = + - @ is shown as text,
// so a name can't run as a formula when the file is opened in Excel).
export function toCsv(rows) {
    const esc = (v) => {
        let s = String(v ?? "");
        if (/^[=+\-@\t\r]/.test(s))
            s = "'" + s;
        return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return "﻿" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
}
