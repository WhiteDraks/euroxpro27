// EUROXPRO'27 delegate app: delegate roster (organizers only).
// The organizers' official list of registered delegates, brought in from a
// registration form export, Excel or Google Sheets (paste or upload a CSV),
// matched to app accounts by e-mail. Also: one-tap export of everyone and
// how to connect another system through the integration API.
// The server checks the organizer role on every call (lib/api.js).
import { getLang, locale } from "./i18n.js";

const R = {
  tr: {
    title: "Delege listesi",
    tile: "Kayıt listesini içe aktar, hesaplarla eşleştir, dışa aktar",
    cTotal: "Listede",
    cSigned: "Uygulamaya kayıtlı",
    cNot: "Henüz kaydolmadı",
    cPending: "Listede, onay bekliyor",
    cOff: "Kayıtlı ama listede yok",
    actions: "İşlemler",
    import: "Liste içe aktar",
    importSub: "CSV yükle ya da Excel / Google Sheets'ten yapıştır",
    export: "Tümünü dışa aktar (CSV)",
    exportSub: "Hesaplar ve listede olup kaydolmayanlar, tek tablo",
    approve: "Listedekileri onayla ({n})",
    approveSub: "E-postası listede olan bekleyen kayıtları onaylar",
    approvedToast: "{n} kişi onaylandı",
    setAuto: "Listedekiler onay beklemesin",
    setAutoHint: "Açıksa e-postası listede olan kişi kaydolunca hemen girer. E-postalar doğrulanmadığı için başkası o adresle kaydolabilir; emin değilsen kapalı bırak ve \"Listedekileri onayla\" düğmesini kullan.",
    importTitle: "Liste içe aktar",
    importHint: "İlk satır sütun başlıkları olmalı. E-posta sütunu zorunlu; diğerleri isteğe bağlı: ad soyad (ya da ad + soyad), LC, ülke, pozisyon, telefon, geliş uçuşu, geliş (2027-03-29 14:30), dönüş uçuşu, dönüş, otel, oda, otobüs, kayıt no, not. Türkçe, İngilizce ve Lehçe başlıklar tanınır. Excel dosyasını \"CSV\" olarak kaydedip yükleyebilir ya da hücreleri kopyalayıp yapıştırabilirsin.",
    kvkkHint: "KVKK: pasaport, TC kimlik, sağlık, alerji, diyet, din, doğum tarihi, cinsiyet ve acil durum kişisi sütunları okunmaz ve saklanmaz.",
    file: "CSV dosyası seç",
    paste: "ya da buraya yapıştır",
    replace: "Mevcut listeyi tamamen değiştir",
    replaceHint: "Kapalıysa yeni kişiler eklenir, var olanlar güncellenir.",
    preview: "Önizle",
    confirm: "İçe aktar",
    cancel: "Vazgeç",
    pvRows: "{n} satır okundu, {v} geçerli",
    pvAdd: "{n} yeni kişi",
    pvUpd: "{n} kişi güncellenecek",
    pvDel: "{n} kişi listeden çıkacak",
    pvLink: "{n} kişinin uygulamada hesabı var, bilgileri dolacak",
    pvFields: "Tanınan sütunlar",
    pvIgnored: "Kullanılmayan sütunlar",
    pvBlocked: "KVKK gereği alınmayan sütunlar",
    pvProblems: "Atlanan satırlar ({n})",
    pvSample: "İlk satırlar",
    doneToast: "{t} kişi aktarıldı, {l} hesap eşleşti",
    done: "{a} yeni, {u} güncellendi · {l} hesap eşleşti, {p} profil doldu, {s} kişi otobüse atandı",
    list: "Liste",
    search: "Ad, e-posta, LC, otel ara",
    fAll: "Tümü",
    fSigned: "Kayıtlı",
    fNot: "Kaydolmadı",
    fPending: "Onay bekliyor",
    empty: "Liste boş. Yukarıdan kayıt listesini içe aktar.",
    noMatch: "Eşleşen kişi yok.",
    notSigned: "Uygulamaya kaydolmadı",
    more: "{n} kişi daha · aramayı daralt",
    account: "Hesabı aç",
    remove: "Listeden çıkar",
    removed: "Listeden çıkarıldı",
    clearAll: "Listeyi tamamen sil",
    clearConfirm: "Emin misin? Tekrar dokun",
    cleared: "Liste silindi",
    clearHint: "Kongreden sonra (en geç 6 ay içinde) listeyi buradan sil. Uygulama hesapları silinmez.",
    history: "Son aktarımlar",
    src_file: "dosya", src_api: "entegrasyon", src_delete: "tek kişi silindi", src_clear: "liste silindi",
    histLine: "{w} · {by} ({s}) · {t} kişi",
    api: "Başka sistemle bağlantı (API)",
    apiOn: "Entegrasyon anahtarı tanımlı. Google Sheets (Apps Script) ya da kayıt platformun aşağıdaki adreslerle listeyi otomatik gönderip çekebilir. Ayrıntılar: docs/delegate-integration.md",
    apiOff: "Kapalı. Açmak için Vercel'de INTEGRATION_TOKEN ortam değişkenine en az 24 karakterlik rastgele bir anahtar yaz ve yeniden deploy et. Ayrıntılar: docs/delegate-integration.md",
    fEmail: "E-posta", fName: "Ad soyad", fLc: "LC", fPos: "Pozisyon",
    hotel: "Otel", room: "Oda", arrival: "Geliş", departure: "Dönüş", bus: "Otobüs", phone: "Telefon", ref: "Kayıt no", note: "Not", country: "Ülke",
    err_no_rows: "Listede satır bulunamadı. İlk satır başlık, altındakiler kişiler olmalı.",
    err_no_email_column: "E-posta sütunu bulunamadı. Başlık satırında \"E-posta\" ya da \"Email\" olmalı.",
    err_email_invalid: "geçersiz e-posta",
    err_duplicate: "tekrar eden e-posta (son satır geçerli)",
  },
  en: {
    title: "Delegate roster",
    tile: "Import the registration list, match accounts, export",
    cTotal: "On the list",
    cSigned: "Signed up in the app",
    cNot: "Not signed up yet",
    cPending: "On the list, waiting",
    cOff: "Signed up, not on the list",
    actions: "Actions",
    import: "Import a list",
    importSub: "Upload a CSV or paste from Excel / Google Sheets",
    export: "Export everyone (CSV)",
    exportSub: "Accounts plus listed people who haven't signed up, one table",
    approve: "Approve people on the list ({n})",
    approveSub: "Approves waiting sign-ups whose e-mail is on the list",
    approvedToast: "{n} approved",
    setAuto: "People on the list don't wait",
    setAutoHint: "When on, someone whose e-mail is on the list gets in as soon as they sign up. E-mail addresses aren't verified, so someone else could sign up with that address; if unsure, leave it off and use \"Approve people on the list\".",
    importTitle: "Import a list",
    importHint: "The first row must be column titles. An e-mail column is required; the rest are optional: full name (or first + last name), LC, country, position, phone, arrival flight, arrival (2027-03-29 14:30), return flight, return, hotel, room, bus, registration no, note. Turkish, English and Polish titles are recognised. Save an Excel file as \"CSV\" and upload it, or copy the cells and paste them.",
    kvkkHint: "KVKK: passport, national ID, health, allergy, diet, religion, date of birth, gender and emergency contact columns are never read or stored.",
    file: "Choose a CSV file",
    paste: "or paste here",
    replace: "Replace the whole list",
    replaceHint: "When off, new people are added and existing ones updated.",
    preview: "Preview",
    confirm: "Import",
    cancel: "Cancel",
    pvRows: "{n} rows read, {v} valid",
    pvAdd: "{n} new people",
    pvUpd: "{n} will be updated",
    pvDel: "{n} will leave the list",
    pvLink: "{n} already have an app account; their details will fill in",
    pvFields: "Columns recognised",
    pvIgnored: "Columns not used",
    pvBlocked: "Columns left out for KVKK",
    pvProblems: "Rows skipped ({n})",
    pvSample: "First rows",
    doneToast: "{t} imported, {l} accounts matched",
    done: "{a} new, {u} updated · {l} accounts matched, {p} profiles filled, {s} put on a bus",
    list: "List",
    search: "Search name, e-mail, LC, hotel",
    fAll: "All",
    fSigned: "Signed up",
    fNot: "Not signed up",
    fPending: "Waiting",
    empty: "The list is empty. Import the registration list above.",
    noMatch: "Nobody matches.",
    notSigned: "Not signed up in the app",
    more: "{n} more · narrow the search",
    account: "Open account",
    remove: "Remove from list",
    removed: "Removed from the list",
    clearAll: "Delete the whole list",
    clearConfirm: "Sure? Tap again",
    cleared: "List deleted",
    clearHint: "After the congress (within 6 months at the latest), delete the list here. App accounts are not deleted.",
    history: "Recent imports",
    src_file: "file", src_api: "integration", src_delete: "one removed", src_clear: "list deleted",
    histLine: "{w} · {by} ({s}) · {t} people",
    api: "Connect another system (API)",
    apiOn: "An integration key is set. Google Sheets (Apps Script) or your registration platform can send and fetch the list automatically. Details: docs/delegate-integration.md",
    apiOff: "Off. To turn it on, set INTEGRATION_TOKEN on Vercel to a random key of at least 24 characters and redeploy. Details: docs/delegate-integration.md",
    fEmail: "E-mail", fName: "Name", fLc: "LC", fPos: "Position",
    hotel: "Hotel", room: "Room", arrival: "Arrival", departure: "Return", bus: "Bus", phone: "Phone", ref: "Reg. no", note: "Note", country: "Country",
    err_no_rows: "No rows found. The first row should be titles, with one person per row below.",
    err_no_email_column: "No e-mail column found. The title row needs \"Email\" or \"E-mail\".",
    err_email_invalid: "invalid e-mail",
    err_duplicate: "repeated e-mail (last row kept)",
  },
  pl: {
    title: "Lista delegatów",
    tile: "Importuj listę rejestracji, dopasuj konta, eksportuj",
    cTotal: "Na liście",
    cSigned: "Zarejestrowani w aplikacji",
    cNot: "Jeszcze niezarejestrowani",
    cPending: "Na liście, czekają",
    cOff: "W aplikacji, poza listą",
    actions: "Działania",
    import: "Importuj listę",
    importSub: "Wgraj CSV lub wklej z Excela / Arkuszy Google",
    export: "Eksportuj wszystkich (CSV)",
    exportSub: "Konta i osoby z listy bez konta, jedna tabela",
    approve: "Zatwierdź osoby z listy ({n})",
    approveSub: "Zatwierdza oczekujących, których e-mail jest na liście",
    approvedToast: "Zatwierdzono: {n}",
    setAuto: "Osoby z listy nie czekają",
    setAutoHint: "Gdy włączone, osoba z e-mailem z listy wchodzi od razu po rejestracji. Adresy e-mail nie są weryfikowane, więc ktoś inny mógłby użyć tego adresu; w razie wątpliwości zostaw wyłączone.",
    importTitle: "Importuj listę",
    importHint: "Pierwszy wiersz to nagłówki. Kolumna e-mail jest wymagana; pozostałe opcjonalne: imię i nazwisko, LC, kraj, stanowisko, telefon, lot przylotu, przylot (2027-03-29 14:30), lot powrotny, wylot, hotel, pokój, autobus, nr rejestracji, uwagi. Rozpoznawane są nagłówki tureckie, angielskie i polskie.",
    kvkkHint: "KVKK: kolumny paszport, PESEL, zdrowie, alergie, dieta, religia, data urodzenia, płeć i kontakt awaryjny nie są odczytywane ani zapisywane.",
    file: "Wybierz plik CSV",
    paste: "lub wklej tutaj",
    replace: "Zastąp całą listę",
    replaceHint: "Gdy wyłączone, nowe osoby są dodawane, istniejące aktualizowane.",
    preview: "Podgląd",
    confirm: "Importuj",
    cancel: "Anuluj",
    pvRows: "Odczytano {n} wierszy, poprawnych {v}",
    pvAdd: "Nowe osoby: {n}",
    pvUpd: "Do aktualizacji: {n}",
    pvDel: "Zniknie z listy: {n}",
    pvLink: "Z kontem w aplikacji: {n} (dane zostaną uzupełnione)",
    pvFields: "Rozpoznane kolumny",
    pvIgnored: "Nieużywane kolumny",
    pvBlocked: "Pominięte ze względu na KVKK",
    pvProblems: "Pominięte wiersze ({n})",
    pvSample: "Pierwsze wiersze",
    doneToast: "Zaimportowano {t}, dopasowano kont: {l}",
    done: "Nowe: {a}, zaktualizowane: {u} · dopasowane konta: {l}, uzupełnione profile: {p}, przydzieleni do autobusu: {s}",
    list: "Lista",
    search: "Szukaj: imię, e-mail, LC, hotel",
    fAll: "Wszyscy",
    fSigned: "W aplikacji",
    fNot: "Bez konta",
    fPending: "Czekają",
    empty: "Lista jest pusta. Zaimportuj listę rejestracji powyżej.",
    noMatch: "Brak wyników.",
    notSigned: "Brak konta w aplikacji",
    more: "Jeszcze {n} · zawęź wyszukiwanie",
    account: "Otwórz konto",
    remove: "Usuń z listy",
    removed: "Usunięto z listy",
    clearAll: "Usuń całą listę",
    clearConfirm: "Na pewno? Dotknij ponownie",
    cleared: "Lista usunięta",
    clearHint: "Po kongresie (najpóźniej w ciągu 6 miesięcy) usuń listę tutaj. Konta w aplikacji pozostaną.",
    history: "Ostatnie importy",
    src_file: "plik", src_api: "integracja", src_delete: "usunięto jedną osobę", src_clear: "lista usunięta",
    histLine: "{w} · {by} ({s}) · {t} osób",
    api: "Połączenie z innym systemem (API)",
    apiOn: "Klucz integracji jest ustawiony. Arkusze Google (Apps Script) lub platforma rejestracji mogą automatycznie wysyłać i pobierać listę. Szczegóły: docs/delegate-integration.md",
    apiOff: "Wyłączone. Aby włączyć, ustaw INTEGRATION_TOKEN w Vercel (losowy klucz, min. 24 znaki) i wdróż ponownie. Szczegóły: docs/delegate-integration.md",
    fEmail: "E-mail", fName: "Imię i nazwisko", fLc: "LC", fPos: "Stanowisko",
    hotel: "Hotel", room: "Pokój", arrival: "Przylot", departure: "Wylot", bus: "Autobus", phone: "Telefon", ref: "Nr rej.", note: "Uwagi", country: "Kraj",
    err_no_rows: "Nie znaleziono wierszy. Pierwszy wiersz to nagłówki, poniżej po jednej osobie.",
    err_no_email_column: "Brak kolumny e-mail. Wiersz nagłówków musi zawierać \"Email\".",
    err_email_invalid: "nieprawidłowy e-mail",
    err_duplicate: "powtórzony e-mail (zachowano ostatni)",
  },
};
export function rt(key, vars = {}) {
  const s = (R[getLang()] || R.en)[key] ?? R.en[key];
  return s == null ? null : s.replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? "");
}
const r = (k, v) => rt(k, v) ?? k;
const FIELD_LABEL = { email: "fEmail", name: "fName", entity: "fLc", country: "country", position: "fPos", phone: "phone", arrivalFlight: "arrival", arrivalAt: "arrival", departureFlight: "departure", departureAt: "departure", hotel: "hotel", room: "room", bus: "bus", ref: "ref", note: "note" };
const fieldName = (f) => {
  const k = FIELD_LABEL[f] || f;
  const flight = f.endsWith("Flight") ? " ✈" : "";
  return (rt(k) || k) + flight;
};

export function makeRoster(ctx) {
  const { h, api, toast, errText, navBar, icon, go, state, posLabel, haptic } = ctx;
  const err = (e) => rt("err_" + (e.code || "")) || errText(e);
  const when = (s) => (s ? new Date(s + ":00+03:00").toLocaleString(locale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }) : "");
  const dateTime = (ms) => new Date(ms).toLocaleString(locale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
  const statusKey = { pending: "stPending", active: "stActive", suspended: "stSuspended", rejected: "stRejected" };
  const statusCls = { pending: "status-wait", active: "status-ok", suspended: "status-off", rejected: "status-off" };

  const twoTap = (label, confirmLabel, cls, action) => {
    let armed = false, timer;
    const btn = h("button", { type: "button", class: cls }, label);
    btn.addEventListener("click", async () => {
      if (!armed) {
        armed = true;
        btn.textContent = confirmLabel;
        btn.classList.add("armed");
        haptic(12);
        timer = setTimeout(() => ((armed = false), (btn.textContent = label), btn.classList.remove("armed")), 4000);
        return;
      }
      clearTimeout(timer);
      btn.disabled = true;
      try {
        await action();
      } finally {
        btn.disabled = false;
      }
    });
    return btn;
  };

  function download(name, text) {
    const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    const a = h("a", { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  // DOM replaceChildren would print null and arrays as text.
  const put = (el, ...kids) => el.replaceChildren(...kids.flat(2).filter((k) => k != null && k !== false));

  function screen(scr) {
    if (state.user?.role !== "admin") return go("/home", { replace: true });
    scr.classList.add("admin-screen", "roster-screen");
    const body = h("div", {}, h("div", { class: "loading" }));
    scr.append(navBar({ title: r("title"), back: "/admin" }), body);
    let data = null, filter = "all", q = "";
    const stat = (n, label, f, cls = "") =>
      h("button", { type: "button", class: "adm-stat " + cls, onclick: () => f && ((filter = f), drawList(), listBox.scrollIntoView({ behavior: "smooth", block: "start" })) }, h("strong", {}, String(n)), h("span", {}, label));
    const row = (ic, title, sub, onclick, cls = "") =>
      h("button", { type: "button", class: "row row-action adm-tool " + cls, onclick }, icon(ic, "row-icon"), h("span", { class: "row-text" }, h("span", { class: "row-value" }, title), h("span", { class: "row-label" }, sub)), icon("chevron", "row-chevron"));

    const importBox = h("div", { class: "rst-import", hidden: true });
    const listBox = h("div", { class: "rst-list" });
    const listItems = h("div", {});
    const chips = h("div", { class: "chips chips-scroll" });
    const search = h("input", { type: "search", class: "search", placeholder: r("search"), "aria-label": r("search"), autocomplete: "off" });
    search.addEventListener("input", () => ((q = search.value.trim().toLowerCase()), drawList()));
    listBox.append(h("h2", { class: "group-header" }, r("list")), h("div", { class: "adm-search" }, search), chips, listItems);

    // ---- import: file or paste -> preview -> confirm
    function openImport() {
      const ta = h("textarea", { class: "bus-import rst-text", rows: 7, placeholder: "E-posta;Ad Soyad;LC;Ülke;Pozisyon;Geliş uçuşu;Geliş;Otel;Oda;Otobüs\nayse@aiesec.net;Ayşe Yılmaz;AIESEC in Ankara;TR;LCP;TK2412;2027-03-29 14:30;Otel A;1204;Otobüs 1", "aria-label": r("paste"), spellcheck: false });
      const fileIn = h("input", { type: "file", accept: ".csv,.tsv,.txt,text/csv,text/plain", class: "rst-file-input", "aria-label": r("file") });
      const fileBtn = h("label", { class: "btn btn-small btn-tinted rst-file" }, icon("list"), h("span", {}, r("file")), fileIn);
      fileIn.addEventListener("change", async () => {
        const f = fileIn.files?.[0];
        if (!f) return;
        if (f.size > 2 * 1024 * 1024) return toast(errText({ code: "too_large" }));
        const buf = await f.arrayBuffer();
        // Excel on Windows still saves "CSV" in Windows-1254/1252 unless told UTF-8.
        let text = new TextDecoder("utf-8").decode(buf);
        if (text.includes("�")) text = new TextDecoder("windows-1254").decode(buf);
        ta.value = text;
        fileBtn.querySelector("span").textContent = f.name;
      });
      const replace = h("input", { type: "checkbox", class: "switch", role: "switch", "aria-label": r("replace") });
      const out = h("div", { class: "rst-preview" });
      const pv = h("button", { type: "button", class: "btn btn-filled" }, r("preview"));
      pv.addEventListener("click", async () => {
        if (!ta.value.trim()) return ta.focus();
        pv.disabled = true;
        try {
          const { preview: p } = await api("POST", "/api/admin/roster/import", { text: ta.value, dryRun: true, replace: replace.checked });
          drawPreview(p);
        } catch (e) {
          out.replaceChildren(h("p", { class: "fineprint bus-warn" }, err(e)));
        }
        pv.disabled = false;
      });
      const line = (txt, cls = "") => h("li", { class: cls }, txt);
      function drawPreview(p) {
        const go2 = h("button", { type: "button", class: "btn btn-filled" }, icon("check"), r("confirm"));
        go2.addEventListener("click", async () => {
          go2.disabled = true;
          try {
            const res = await api("POST", "/api/admin/roster/import", { text: ta.value, replace: replace.checked });
            const x = res.result;
            haptic();
            toast(r("doneToast", { t: x.total, l: x.linked }));
            importBox.hidden = true;
            importBox.replaceChildren();
            await load();
            body.prepend(h("p", { class: "fineprint rst-done" }, r("done", { a: x.added, u: x.updated, l: x.linked, p: x.profiles, s: x.seated })));
          } catch (e) {
            toast(err(e));
            go2.disabled = false;
          }
        });
        out.replaceChildren(
          h("div", { class: "group rst-pv-card" },
            h("ul", { class: "rst-pv" },
              line(r("pvRows", { n: p.rows, v: p.valid }), "strong"),
              line(r("pvAdd", { n: p.added })),
              p.updated ? line(r("pvUpd", { n: p.updated })) : null,
              p.removed ? line(r("pvDel", { n: p.removed }), "warn") : null,
              line(r("pvLink", { n: p.linked }))),
            h("p", { class: "rst-pv-k" }, r("pvFields")),
            h("div", { class: "rst-tags" }, p.fields.map((f) => h("span", { class: "status status-ok" }, fieldName(f)))),
            p.blocked.length ? [h("p", { class: "rst-pv-k" }, r("pvBlocked")), h("div", { class: "rst-tags" }, p.blocked.map((f) => h("span", { class: "status status-wait" }, f)))] : null,
            p.ignored.length ? [h("p", { class: "rst-pv-k" }, r("pvIgnored")), h("div", { class: "rst-tags" }, p.ignored.map((f) => h("span", { class: "status status-off" }, f)))] : null,
            p.problemCount ? [h("p", { class: "rst-pv-k" }, r("pvProblems", { n: p.problemCount })), h("ul", { class: "rst-problems" }, p.problems.map((x) => h("li", {}, `#${x.line} ${x.value || ""} · ${rt("err_" + x.error) || x.error}`)))] : null,
            h("p", { class: "rst-pv-k" }, r("pvSample")),
            h("div", { class: "rst-sample" }, p.sample.map((e) => h("div", { class: "rst-sample-row" }, h("strong", {}, e.name || e.email), h("span", {}, [e.email, e.entity, e.country, e.position, e.arrivalFlight, when(e.arrivalAt), e.hotel, e.room, e.bus].filter(Boolean).join(" · ")))))),
          go2);
      }
      importBox.replaceChildren(
        h("h2", { class: "group-header" }, r("importTitle")),
        h("div", { class: "group rst-import-card" },
          h("p", { class: "fineprint rst-hint" }, r("importHint")),
          h("p", { class: "fineprint rst-hint rst-kvkk" }, r("kvkkHint")),
          fileBtn,
          h("p", { class: "fineprint rst-or" }, r("paste")),
          ta,
          h("label", { class: "row adm-switch" }, h("span", { class: "row-text" }, h("span", { class: "row-value" }, r("replace")), h("span", { class: "row-label" }, r("replaceHint"))), replace)),
        h("div", { class: "rst-btns" }, pv, h("button", { type: "button", class: "btn btn-muted", onclick: () => ((importBox.hidden = true), importBox.replaceChildren()) }, r("cancel"))),
        out);
      importBox.hidden = false;
      importBox.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    const FILTERS = [["all", "fAll"], ["signed", "fSigned"], ["not", "fNot"], ["pending", "fPending"]];
    const fits = (e, f) => f === "all" || (f === "signed" ? !!e.user : f === "not" ? !e.user : e.user?.status === "pending");
    const SHOW = 200;
    function drawList() {
      if (!data) return;
      const list = data.entries;
      chips.replaceChildren(...FILTERS.map(([f, k]) => h("button", { type: "button", class: "chip" + (f === filter ? " on" : ""), onclick: () => ((filter = f), drawList()) }, `${r(k)} · ${list.filter((e) => fits(e, f)).length}`)));
      if (!list.length) return listItems.replaceChildren(h("p", { class: "empty" }, r("empty")));
      const shown = list.filter((e) => fits(e, filter) && (!q || `${e.name || ""} ${e.email} ${e.entity || ""} ${e.hotel || ""} ${e.room || ""} ${e.bus || ""} ${e.ref || ""}`.toLowerCase().includes(q)));
      put(listItems,
        shown.length
          ? h("div", { class: "group" }, shown.slice(0, SHOW).map(entryRow))
          : h("p", { class: "empty" }, r("noMatch")),
        shown.length > SHOW ? h("p", { class: "fineprint" }, r("more", { n: shown.length - SHOW })) : null);
    }
    function entryRow(e) {
      const sub = [e.position && posLabel(e.position), e.entity, e.country].filter(Boolean).join(" · ");
      const badge = e.user
        ? h("span", { class: "status " + (statusCls[e.user.status] || "") }, ctx.adminText(statusKey[e.user.status] || "stActive"))
        : h("span", { class: "status status-off" }, r("notSigned"));
      const details = h("div", { class: "rst-details", hidden: true });
      const head = h("button", { type: "button", class: "row rst-row", "aria-expanded": "false" },
        h("span", { class: "row-text" },
          h("span", { class: "row-value" }, e.name || e.email),
          h("span", { class: "row-label" }, [e.email, sub].filter(Boolean).join(" · ")),
          h("span", { class: "adm-badges" }, badge, e.bus ? h("span", { class: "status status-off" }, "🚌 " + e.bus) : null)),
        icon("chevron", "row-chevron rst-chev"));
      head.addEventListener("click", () => {
        const open = details.hidden;
        details.hidden = !open;
        head.setAttribute("aria-expanded", String(open));
        head.classList.toggle("open", open);
        if (open && !details.childElementCount) {
          const info = (k, v) => (v ? h("div", { class: "rst-kv" }, h("span", {}, r(k)), h("strong", {}, v)) : null);
          put(details,
            info("arrival", [e.arrivalFlight, when(e.arrivalAt)].filter(Boolean).join(" · ")),
            info("departure", [e.departureFlight, when(e.departureAt)].filter(Boolean).join(" · ")),
            info("hotel", e.hotel), info("room", e.room), info("bus", e.bus), info("phone", e.phone), info("ref", e.ref), info("note", e.note),
            h("div", { class: "rst-row-actions" },
              e.user ? h("a", { href: "/admin/users/" + e.user.id, "data-link": true, class: "btn btn-small btn-tinted" }, r("account")) : null,
              twoTap(r("remove"), r("clearConfirm"), "btn btn-small btn-muted", async () => {
                try {
                  await api("POST", "/api/admin/roster/delete", { email: e.email });
                  toast(r("removed"));
                  load();
                } catch (x) {
                  toast(err(x));
                }
              })));
        }
      });
      return h("div", { class: "rst-item" }, head, details);
    }

    async function load() {
      try {
        data = await api("GET", "/api/admin/roster");
      } catch (e) {
        return body.replaceChildren(h("p", { class: "empty" }, err(e)));
      }
      const c = data.counts;
      const auto = h("input", { type: "checkbox", class: "switch", role: "switch", "aria-label": r("setAuto") });
      auto.checked = data.settings.rosterApprove;
      auto.addEventListener("change", async () => {
        auto.disabled = true;
        try {
          const x = await api("POST", "/api/admin/settings", { rosterApprove: auto.checked });
          auto.checked = !!x.settings.rosterApprove;
          toast(ctx.adminText("saved") || "✓");
        } catch (e) {
          auto.checked = !auto.checked;
          toast(err(e));
        }
        auto.disabled = false;
      });
      const approveRow = c.pending
        ? row("check", r("approve", { n: c.pending }), r("approveSub"), async (ev) => {
            ev.currentTarget.disabled = true;
            try {
              const x = await api("POST", "/api/admin/roster/approve");
              haptic();
              toast(r("approvedToast", { n: x.approved }));
            } catch (e) {
              toast(err(e));
            }
            load();
          }, "rst-approve")
        : null;
      put(body,
        h("div", { class: "adm-stats rst-stats" },
          stat(c.total, r("cTotal"), "all"),
          stat(c.signedUp, r("cSigned"), "signed"),
          stat(c.notSignedUp, r("cNot"), "not"),
          stat(c.pending, r("cPending"), "pending", c.pending ? "hot" : "")),
        c.notOnList ? h("p", { class: "fineprint" }, `${r("cOff")}: ${c.notOnList}`) : null,
        h("h2", { class: "group-header" }, r("actions")),
        h("div", { class: "group" },
          row("plus", r("import"), r("importSub"), openImport),
          row("list", r("export"), r("exportSub"), async (ev) => {
            const b = ev.currentTarget;
            b.disabled = true;
            try {
              const x = await api("GET", "/api/admin/export");
              download(`euroxpro-delegeler-${new Date().toISOString().slice(0, 10)}.csv`, x.csv);
            } catch (e) {
              toast(err(e));
            }
            b.disabled = false;
          }),
          approveRow),
        h("div", { class: "group group-spaced" },
          h("label", { class: "row adm-switch" }, h("span", { class: "row-text" }, h("span", { class: "row-value" }, r("setAuto")), h("span", { class: "row-label" }, r("setAutoHint"))), auto)),
        importBox,
        listBox,
        data.log.length
          ? [h("h2", { class: "group-header" }, r("history")),
             h("div", { class: "group rst-log" }, data.log.map((x) => h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-label" }, r("histLine", { w: dateTime(x.at), by: x.by || "?", s: r("src_" + x.source) || x.source, t: x.total ?? "" })))))) ]
          : null,
        h("h2", { class: "group-header" }, r("api")),
        h("div", { class: "group rst-api" },
          h("p", { class: "fineprint rst-hint" }, data.integration ? r("apiOn") : r("apiOff")),
          data.integration ? h("code", { class: "rst-code" }, `GET  ${location.origin}/api/integration/delegates\nPOST ${location.origin}/api/integration/roster\nAuthorization: Bearer <INTEGRATION_TOKEN>`) : null),
        c.total
          ? h("div", { class: "adm-danger" },
              h("p", { class: "fineprint" }, r("clearHint")),
              twoTap(r("clearAll"), r("clearConfirm"), "btn adm-delete", async () => {
                try {
                  await api("POST", "/api/admin/roster/delete", { all: true });
                  toast(r("cleared"));
                  load();
                } catch (e) {
                  toast(err(e));
                }
              }))
          : null
      );
      drawList();
    }
    load();
  }

  return { screen };
}
