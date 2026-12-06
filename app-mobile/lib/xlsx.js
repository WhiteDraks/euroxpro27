// ============================================================
// Tiny .xlsx writer with no npm packages (the app has none).
// An .xlsx file is a zip of a few XML files; this builds them and zips
// them with Node's own zlib. Enough for plain tables: text, numbers,
// dates, a bold header row, frozen header, filter buttons and widths.
//
//   xlsx([{ name: "Orders", cols: [{ title, width, type }], rows: [[...]] }])
//   -> Buffer
//
// Column type: "text" (default), "int", "eur" (number shown as € 0.00) or
// "date" (a JS timestamp in ms, shown in Istanbul time).
// ============================================================
import { deflateRawSync } from "zlib";

const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++)
            c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        t[n] = c >>> 0;
    }
    return t;
})();
function crc32(buf) {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++)
        c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

// Minimal zip (deflate, no zip64): fine for files far below 4 GB.
export function zip(files) {
    const local = [];
    const central = [];
    let offset = 0;
    // 1980-01-01 00:00 in DOS time: the date inside the zip does not matter.
    const time = 0, date = (0 << 9) | (1 << 5) | 1;
    for (const f of files) {
        const name = Buffer.from(f.name, "utf8");
        const data = Buffer.isBuffer(f.data) ? f.data : Buffer.from(f.data, "utf8");
        const comp = deflateRawSync(data);
        const crc = crc32(data);
        const head = Buffer.alloc(30);
        head.writeUInt32LE(0x04034b50, 0);
        head.writeUInt16LE(20, 4);
        head.writeUInt16LE(0x0800, 6); // UTF-8 names
        head.writeUInt16LE(8, 8); // deflate
        head.writeUInt16LE(time, 10);
        head.writeUInt16LE(date, 12);
        head.writeUInt32LE(crc, 14);
        head.writeUInt32LE(comp.length, 18);
        head.writeUInt32LE(data.length, 22);
        head.writeUInt16LE(name.length, 26);
        head.writeUInt16LE(0, 28);
        local.push(head, name, comp);
        const cen = Buffer.alloc(46);
        cen.writeUInt32LE(0x02014b50, 0);
        cen.writeUInt16LE(20, 4);
        cen.writeUInt16LE(20, 6);
        cen.writeUInt16LE(0x0800, 8);
        cen.writeUInt16LE(8, 10);
        cen.writeUInt16LE(time, 12);
        cen.writeUInt16LE(date, 14);
        cen.writeUInt32LE(crc, 16);
        cen.writeUInt32LE(comp.length, 20);
        cen.writeUInt32LE(data.length, 24);
        cen.writeUInt16LE(name.length, 28);
        cen.writeUInt32LE(offset, 42);
        central.push(cen, name);
        offset += head.length + name.length + comp.length;
    }
    const cenBuf = Buffer.concat(central);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(files.length, 8);
    end.writeUInt16LE(files.length, 10);
    end.writeUInt32LE(cenBuf.length, 12);
    end.writeUInt32LE(offset, 16);
    return Buffer.concat([...local, cenBuf, end]);
}

// XML 1.0 forbids most control characters, even escaped.
const xml = (v) => String(v ?? "")
    .replace(/[^\u0009\u000A\u000D -퟿-�\u{10000}-\u{10FFFF}]/gu, "")
    .replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function colName(i) {
    let s = "";
    for (i++; i > 0; i = Math.floor((i - 1) / 26))
        s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
    return s;
}

// Excel stores dates as days since 1899-12-30, in local time; the congress
// and the organizers are in Türkiye (UTC+3 all year).
const TR_OFFSET_MS = 3 * 3600 * 1000;
const excelDate = (ms) => (ms + TR_OFFSET_MS) / 86400000 + 25569;

// Style ids in styles.xml below.
const S = { text: 0, head: 1, date: 2, eur: 3, int: 0, bold: 4, boldEur: 5 };

function cell(ref, v, type, bold) {
    if (v === null || v === undefined || v === "")
        return "";
    if (type === "date" && Number.isFinite(v))
        return `<c r="${ref}" s="${S.date}"><v>${excelDate(v)}</v></c>`;
    if ((type === "eur" || type === "int") && Number.isFinite(Number(v)) && typeof v !== "string")
        return `<c r="${ref}"${type === "eur" ? ` s="${bold ? S.boldEur : S.eur}"` : bold ? ` s="${S.bold}"` : ""}><v>${Number(v)}</v></c>`;
    // Text that a spreadsheet would run as a formula is written as text anyway
    // (inline strings are never evaluated), so a name like "=HYPERLINK(...)"
    // stays harmless.
    return `<c r="${ref}" t="inlineStr"${bold ? ` s="${S.bold}"` : ""}><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
}

function sheetXml({ cols, rows, boldRows = [] }) {
    const last = colName(cols.length - 1);
    const head = `<row r="1">${cols.map((c, i) => `<c r="${colName(i)}1" t="inlineStr" s="${S.head}"><is><t xml:space="preserve">${xml(c.title)}</t></is></c>`).join("")}</row>`;
    const bold = new Set(boldRows);
    const body = rows.map((row, ri) => {
        const r = ri + 2;
        return `<row r="${r}">${cols.map((c, ci) => cell(`${colName(ci)}${r}`, row[ci], c.type, bold.has(ri))).join("")}</row>`;
    }).join("");
    const lastRow = Math.max(1, rows.length + 1);
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width || 14}" customWidth="1"/>`).join("")}</cols>
<sheetData>${head}${body}</sheetData>
${rows.length ? `<autoFilter ref="A1:${last}${lastRow}"/>` : ""}
</worksheet>`;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="dd.mm.yyyy hh:mm"/><numFmt numFmtId="165" formatCode="&quot;€&quot;#,##0.00"/></numFmts>
<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFBFAF4"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF720000"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="6">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="165" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

export function xlsx(sheets) {
    const n = sheets.length;
    const ids = sheets.map((_, i) => i + 1);
    // Sheet names: max 31 chars, none of []:*?/\ .
    const names = sheets.map((s) => String(s.name).replace(/[[\]:*?/\\]/g, " ").slice(0, 31));
    return zip([
        { name: "[Content_Types].xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${ids.map((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("\n")}
</Types>` },
        { name: "_rels/.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
        { name: "xl/workbook.xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${ids.map((i) => `<sheet name="${xml(names[i - 1])}" sheetId="${i}" r:id="rId${i}"/>`).join("")}</sheets>
${sheets.some((s) => s.rows.length) ? `<definedNames>${sheets.map((s, i) => (s.rows.length ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xml(names[i]).replace(/'/g, "''")}'!$A$1:$${colName(s.cols.length - 1)}$${s.rows.length + 1}</definedName>` : "")).join("")}</definedNames>` : ""}
</workbook>` },
        { name: "xl/_rels/workbook.xml.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${ids.map((i) => `<Relationship Id="rId${i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i}.xml"/>`).join("\n")}
<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>` },
        { name: "xl/styles.xml", data: STYLES },
        ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml(s) })),
    ]);
}
