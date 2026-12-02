# Delegate data integration (delegate app)

The delegate app keeps the organizers' **delegate roster**: the official list of who registered for the congress, brought in from outside the app and matched to app accounts by e-mail. Code: `app-mobile/lib/roster.js` (CSV reader, column recognition, KVKK filter) and the "delegate roster" section of `app-mobile/lib/api.js`. Screen: **Yönetim paneli → Delege listesi** (`/admin/roster`).

## What it does

- **Import** a CSV (upload) or cells pasted from Excel / Google Sheets. The first row is the column titles; an e-mail column is required. Titles in Turkish, English and Polish are recognised (e-posta / email, ad soyad / name or ad + soyad, LC, ülke / country, pozisyon / position, telefon, geliş uçuşu, geliş, dönüş uçuşu, dönüş, otel, oda, otobüs, kayıt no, not). A **preview** shows what will be added, updated or removed and which columns were recognised, ignored or left out, before anything is written. "Replace the whole list" swaps the list; otherwise it is merged by e-mail.
- **Match accounts by e-mail**, at import and whenever someone signs up later: the roster fills the delegate's LC, position and arrival flight if they left them empty, sets the official country, and puts them on the named airport bus unless an organizer has already seated them (transfer screen wins). Accounts on the list show a "Listede" badge, and the user page shows the roster details (hotel, room, flights, phone ...).
- **Approve people on the list** in one tap. Optional setting "People on the list don't wait" lets listed e-mails in straight away; it is **off by default** because e-mail addresses are not verified.
- **Export everyone** as one CSV: app accounts (status, approval, KVKK consent date, bus, flight) plus listed people who haven't signed up. Cells starting with `= + - @` are made safe for Excel.
- **History** of the last imports (who, when, how many) and **delete the whole list** after the congress.

## KVKK

Columns for passport, national ID, PESEL, health, allergy, diet, religion, date of birth, gender and emergency contact are **never read or stored**, even if the file has them; the preview lists them as "left out for KVKK". The privacy notice (`public/kvkk.js`, version `2026-12-02`) now names the congress registration list as a data source and lists the roster fields. The notice is still a draft for a lawyer to review. Delete the roster within 6 months after the congress (button at the bottom of the screen); app accounts are not affected.

## Integration API (another system, Google Sheets)

Off until `INTEGRATION_TOKEN` is set on the app's Vercel project (a random string of at least 24 characters, e.g. `openssl rand -base64 32`), then redeploy. Every call sends `Authorization: Bearer <INTEGRATION_TOKEN>`. 120 calls per hour per address.

| Call | What it does |
| --- | --- |
| `GET /api/integration/delegates` | Everyone, same columns as the CSV export, as JSON `{ delegates: [...], count, at }` |
| `POST /api/integration/roster` | Body `{ "delegates": [{ "email", "name", "entity", "country", "position", "phone", "arrivalFlight", "arrivalAt", "departureFlight", "departureAt", "hotel", "room", "bus", "ref", "note" }], "replace": false }` or `{ "csv": "<file text>" }`. Same matching as an import. Returns `{ result, problems }` |

Dates are Türkiye time, `2027-03-29 14:30` (also `29.03.2027 14:30`). Country may be a name or a two-letter code.

### Google Sheets: send the sheet to the app (Apps Script)

Extensions → Apps Script, paste, set the token under Project Settings → Script properties (`TOKEN`), run `pushRoster` (or add a time trigger, e.g. every hour):

```js
const APP = "https://app-mobile-murex.vercel.app";
function pushRoster() {
  const rows = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0].getDataRange().getDisplayValues();
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const res = UrlFetchApp.fetch(APP + "/api/integration/roster", {
    method: "post",
    contentType: "application/json",
    headers: { Authorization: "Bearer " + PropertiesService.getScriptProperties().getProperty("TOKEN") },
    payload: JSON.stringify({ csv }),
    muteHttpExceptions: true,
  });
  Logger.log(res.getResponseCode() + " " + res.getContentText());
}
// Pull who signed up / was approved back into a second sheet.
function pullStatus() {
  const res = UrlFetchApp.fetch(APP + "/api/integration/delegates", { headers: { Authorization: "Bearer " + PropertiesService.getScriptProperties().getProperty("TOKEN") } });
  const list = JSON.parse(res.getContentText()).delegates;
  const cols = Object.keys(list[0] || { email: "" });
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("App") || SpreadsheetApp.getActiveSpreadsheet().insertSheet("App");
  sh.clearContents();
  sh.getRange(1, 1, list.length + 1, cols.length).setValues([cols, ...list.map((d) => cols.map((c) => d[c]))]);
}
```

Keep the token out of the sheet itself and out of shared documents.

## Storage

- `drost` hash: e-mail → entry JSON (fields above plus `src`, `at`). Up to 5000 entries.
- `drostlog` list: last 30 imports/deletions.
- User record: `roster: true`, `country` (ISO code) when matched.
- Setting `rosterApprove` in `dset`.
