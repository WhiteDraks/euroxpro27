"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle, ArrowDown, ArrowUp, CheckCircle2, ExternalLink, ImageUp, Loader2, LogOut, Plus, RotateCcw, Save, Trash2,
} from "lucide-react";
import type { SiteContent } from "@/lib/content";
import { TEAM_CONTACT_KEYS, teamContactError, type TeamContactKey } from "@/lib/team-contact";
import { cn } from "@/lib/utils";

// ============================================================
// /admin content editor. Renders a form for every text and photo in
// content/site.json, so new fields show up here automatically.
// ============================================================

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
type Path = (string | number)[];
type PendingUpload = { path: string; sha: string };
type StorageMode = "github" | "filesystem" | "unconfigured";

const TABS: { key: keyof SiteContent; label: string; href: string }[] = [
  { key: "home", label: "Ana Sayfa", href: "/" },
  { key: "congress", label: "The Congress", href: "/congress" },
  { key: "exploreAntalya", label: "Explore Antalya", href: "/explore-antalya" },
  { key: "gallery", label: "Galeri (Ana Sayfa)", href: "/" },
  { key: "previousEditions", label: "Önceki Edisyonlar", href: "/congress" },
  { key: "partners", label: "Partnerler", href: "/congress" },
  { key: "team", label: "Ekip", href: "/team" },
  { key: "faq", label: "SSS ve Ulaşım", href: "/faq" },
];

// Tabs whose top-level keys are page sections (shown as collapsible cards).
const SECTIONED_TABS = new Set<keyof SiteContent>(["home", "congress", "exploreAntalya"]);

const SECTION_LABELS: Record<string, string> = {
  hero: "Giriş bölümü (büyük fotoğraf ve başlık)",
  news: "Duyurular bölümü",
  tiles: "Ne arıyorsun? kutuları",
  city: "Antalya fotoğrafları",
  dimensions: "Üç boyut kartları",
  pillars: "Dört sütun",
  destination: "Antalya tanıtım kartları",
  delegatePrep: "Delege hazırlık bandı",
  merch: "Merch önizleme",
  closing: "Kapanış ve iletişim",
  about: "Kongre hakkında ve hedefler",
  schedule: "Program (gün gün)",
  evenings: "Akşam etkinlikleri (program yayınlanınca görünür)",
  tabs: "Sekme adları",
  attractions: "Gezilecek yerler",
  food: "Yemek ve kültür",
  phrases: "Türkçe ifadeler",
  map: "Harita ve konumlar",
  weather: "İklim",
  countdown: "Geri sayım sayacı",
};

const FIELD_LABELS: Record<string, string> = {
  hero: "Sayfa başı",
  image: "Fotoğraf",
  imageAlt: "Fotoğraf açıklaması (alt metin)",
  eyebrow: "Üst etiket",
  kicker: "Küçük üst başlık",
  title: "Başlık",
  titleLine1: "Başlık – 1. satır",
  titleLine2: "Başlık – 2. satır",
  photoCaption: "Fotoğraf alt yazısı",
  supportingLine: "Destek cümlesi",
  themeNote: "Tema notu",
  intro: "Giriş metni",
  description: "Açıklama",
  desc: "Açıklama",
  text: "Metin",
  items: "Öğeler",
  label: "Etiket",
  focus: "Alt not",
  cardFooter: "Kart alt yazısı",
  buttonText: "Buton yazısı",
  primaryButton: "Birinci buton",
  secondaryButton: "İkinci buton",
  tertiaryButton: "Üçüncü buton",
  linkText: "Bağlantı yazısı",
  itemLinkText: "Ürün bağlantı yazısı",
  badge: "Rozet yazısı",
  notice: "Bilgi notu",
  paragraphs: "Paragraflar",
  objectivesTitle: "Hedefler başlığı",
  objectives: "Hedefler",
  datesLabel: "Tarih etiketi",
  cityLabel: "Şehir etiketi",
  venueLabel: "Mekân etiketi",
  published: "Programı yayınla (kapalıyken \"Coming soon\" görünür)",
  comingSoonBadge: "\"Coming soon\" rozeti",
  comingSoonTitle: "\"Coming soon\" başlığı",
  comingSoonText: "\"Coming soon\" metni",
  comingSoonButton: "\"Coming soon\" buton yazısı",
  showDraftNotice: "Taslak program uyarısını göster",
  draftNotice: "Taslak program uyarısı",
  days: "Günler",
  day: "Gün numarası",
  date: "Tarih",
  sessions: "Oturumlar",
  time: "Saat",
  endTime: "Bitiş saati",
  type: "Tür",
  location: "Yer",
  speaker: "Konuşmacı",
  dressCode: "Kıyafet kuralı",
  dressCodeLabel: "Kıyafet kuralı etiketi",
  dress: "Kıyafet kuralı",
  tag: "Etiket",
  name: "Ad",
  category: "Kategori",
  period: "Dönem",
  tips: "Öneri",
  tipLabel: "Öneri etiketi",
  area: "Bölge",
  etiquetteTitle: "Görgü kuralları başlığı",
  etiquette: "Görgü kuralları",
  pronunciationLabel: "Okunuş etiketi",
  tr: "Türkçe",
  en: "İngilizce",
  pronunciation: "Okunuş",
  locations: "Konumlar",
  address: "Adres",
  mapUrl: "Google Maps bağlantısı",
  placeholder: "Adres henüz kesin değil",
  routingTitle: "Rota kutusu başlığı",
  routingText: "Rota kutusu metni",
  overviewTitle: "Harita kutusu başlığı",
  overviewText: "Harita kutusu metni",
  season: "Dönem",
  temp: "Sıcaklık",
  notes: "Notlar",
  filterAll: "Filtre: tümü",
  filterConferences: "Filtre: konferanslar",
  filterAntalya: "Filtre: Antalya",
  showMoreButton: "“Daha fazla” butonu",
  yearOrArea: "Yıl / bölge rozeti",
  caption: "Alt yazı",
  isHistorical: "Geçmiş konferans fotoğrafı",
  disclaimerTitle: "Uyarı başlığı",
  disclaimer: "Uyarı metni",
  year: "Yıl",
  country: "Ülke",
  delegatesMetric: "Delege sayısı yazısı",
  delegatesCount: "Delege sayısı",
  countriesCount: "Ülke sayısı",
  partnersCount: "Partner sayısı",
  theme: "Tema",
  summary: "Özet",
  highlights: "Öne çıkanlar",
  statusBadge: "Durum rozeti",
  statusTitle: "Durum başlığı",
  statusText: "Durum metni",
  daysLabel: "Gün etiketi",
  hoursLabel: "Saat etiketi",
  minutesLabel: "Dakika etiketi",
  secondsLabel: "Saniye etiketi",
  liveText: "Kongre sırasında gösterilen yazı",
  endedText: "Kongre bittikten sonra gösterilen yazı",
  comingSoonLabel: "İsim boşken gösterilen yazı",
  members: "Ekip üyeleri",
  role: "Görev",
  department: "Birim",
  bio: "Kısa tanıtım",
  email: "E-posta",
  phone: "Telefon",
  telegram: "Telegram",
  linkedin: "LinkedIn",
  instagram: "Instagram",
  contactTitle: "İletişim kutusu başlığı",
  contactText: "İletişim kutusu metni",
  contactButton: "İletişim butonu",
  travel: "Ulaşım bilgileri (havalimanı, otel, vize)",
  link: "Bağlantı adresi",
  categories: "Soru kategorileri",
  question: "Soru",
  answer: "Cevap",
  searchPlaceholder: "Arama kutusu yazısı",
  allLabel: "Filtre: tümü",
  emptyTitle: "Sonuç yok başlığı",
  emptyText: "Sonuç yok metni",
  ctaTitle: "Alt kutu başlığı",
  ctaText: "Alt kutu metni",
  ctaButton: "Alt kutu butonu",
};

const ENUM_OPTIONS: Record<string, string[]> = {
  "congress.schedule.days[].sessions[].type": ["plenary", "workshop", "networking", "social", "break", "logistics"],
  "gallery.items[].category": ["conferences", "antalya"],
  "exploreAntalya.map.locations[].category": ["accommodation", "venue", "transport", "attraction"],
};

const LONG_TEXT_KEYS = new Set([
  "intro", "description", "desc", "text", "notice", "draftNotice", "summary", "caption",
  "disclaimer", "statusText", "tips", "notes", "routingText", "supportingLine",
  "bio", "answer", "contactText", "ctaText", "emptyText",
]);

const SUMMARY_KEYS = ["title", "name", "role", "question", "label", "season", "tr", "date", "time"];
const HIDDEN_KEYS = new Set(["id"]);
// Lists whose photo may stay empty (a placeholder is shown on the site).
const OPTIONAL_IMAGE_LISTS = new Set(["team.members"]);
const MAX_IMAGE_SIDE = 2000;
// Profile photos are cropped to a square; the site shows them in a circle.
const PROFILE_PHOTO_SIDE = 800;

// Hints for the contact fields of a team member (all optional).
const CONTACT_FIELDS: Record<TeamContactKey, { type: string; placeholder: string; hint: string }> = {
  email: { type: "email", placeholder: "ad.soyad@aiesec.net", hint: "" },
  phone: { type: "tel", placeholder: "+90 555 123 45 67", hint: "Ülke koduyla yazın." },
  telegram: { type: "text", placeholder: "@kullaniciadi", hint: "Telegram kullanıcı adı veya t.me adresi." },
  linkedin: { type: "url", placeholder: "https://www.linkedin.com/in/kullanici-adi", hint: "" },
  instagram: { type: "text", placeholder: "@kullaniciadi", hint: "Kullanıcı adı veya profil adresi." },
};

function isTeamMemberPath(path: Path) {
  return schemaPath(path.slice(0, -1)) === "team.members[]";
}

function isImageKey(key: string | number | undefined) {
  return typeof key === "string" && /image$/i.test(key);
}

function labelFor(key: string | number) {
  if (typeof key === "number") return `${key + 1}.`;
  if (FIELD_LABELS[key]) return FIELD_LABELS[key];
  return key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
}

function schemaPath(path: Path) {
  return path.map((p) => (typeof p === "number" ? "[]" : p)).join(".").replace(/\.\[\]/g, "[]");
}

function setIn(target: Json, path: Path, value: Json): Json {
  if (path.length === 0) return value;
  const [head, ...rest] = path;
  if (Array.isArray(target)) {
    const copy = [...target];
    copy[head as number] = setIn(copy[head as number], rest, value);
    return copy;
  }
  const obj = target as Record<string, Json>;
  return { ...obj, [head]: setIn(obj[head as string], rest, value) };
}

// Builds an empty list item with every field the existing items use.
function blankItem(siblings: Json[], emptyImages = false): Json {
  const sample = siblings[0];
  if (typeof sample === "string" || sample === undefined) return "";
  if (typeof sample === "number") return 0;
  if (typeof sample === "boolean") return sample;
  if (Array.isArray(sample)) return [];
  if (sample === null) return null;
  const item: Record<string, Json> = {};
  for (const sibling of siblings) {
    if (!sibling || typeof sibling !== "object" || Array.isArray(sibling)) continue;
    for (const [key, value] of Object.entries(sibling)) {
      if (key in item) continue;
      if (key === "id") item[key] = `item-${Date.now().toString(36)}`;
      else if (isImageKey(key)) item[key] = emptyImages ? "" : value; // otherwise keep a valid photo until a new one is uploaded
      else if (typeof value === "string") item[key] = "";
      else if (typeof value === "number") item[key] = 0;
      else if (typeof value === "boolean") item[key] = value;
      else if (Array.isArray(value)) item[key] = [];
      else item[key] = value;
    }
  }
  return item;
}

// Counts the edited fields between two versions, for the save bar.
function countChanges(a: Json, b: Json): number {
  if (a === b) return 0;
  if (Array.isArray(a) && Array.isArray(b)) {
    let count = Math.abs(a.length - b.length);
    for (let i = 0; i < Math.min(a.length, b.length); i++) count += countChanges(a[i], b[i]);
    return count;
  }
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
    let count = 0;
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) count += countChanges(a[key], b[key]);
    return count;
  }
  return 1;
}

async function compressImage(file: File, square = false): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  if (square) {
    // Centre crop, a little above the middle so faces in portrait photos stay in.
    const side = Math.min(bitmap.width, bitmap.height);
    const sx = (bitmap.width - side) / 2;
    const sy = (bitmap.height - side) * 0.3;
    const out = Math.min(PROFILE_PHOTO_SIDE, side);
    canvas.width = out;
    canvas.height = out;
    canvas.getContext("2d")!.drawImage(bitmap, sx, sy, side, side, 0, 0, out, out);
  } else {
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  }
  bitmap.close();
  const encode = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.82));
  const webp = await encode("image/webp");
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await encode("image/jpeg");
  if (!jpeg) throw new Error("encode failed");
  return jpeg;
}

type EditorContext = {
  update: (path: Path, value: Json) => void;
  previews: Record<string, string>;
  onUploaded: (src: string, preview: string, pending: PendingUpload | null) => void;
  uploadsEnabled: boolean;
};

export function ContentEditor({ initialContent, mode, weakPassword = false }: { initialContent: SiteContent; mode: StorageMode; weakPassword?: boolean }) {
  const router = useRouter();
  const [data, setData] = useState<Json>(initialContent as unknown as Json);
  const [savedData, setSavedData] = useState<Json>(initialContent as unknown as Json);
  const [tab, setTab] = useState<keyof SiteContent>("home");
  const [pending, setPending] = useState<PendingUpload[]>([]);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<{ kind: "ok" | "error" | "info"; text: string; details?: string[]; link?: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const changes = useMemo(() => countChanges(data, savedData), [data, savedData]);
  const dirty = changes > 0;
  const canSave = dirty && !saving && mode !== "unconfigured";

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Ctrl+S / Cmd+S saves, like in a word processor.
  const saveRef = useRef<() => void>(() => {});
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const ctx: EditorContext = {
    update: (path, value) => {
      setData((current) => setIn(current, path, value));
      setStatus((current) => (current?.kind === "ok" ? null : current));
    },
    previews,
    onUploaded: (src, preview, upload) => {
      setPreviews((p) => ({ ...p, [src]: preview }));
      if (upload) setPending((p) => [...p, upload]);
    },
    uploadsEnabled: mode !== "unconfigured",
  };

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setStatus({ kind: "info", text: "Kaydediliyor…" });
    const response = await fetch("/api/admin/content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: data, uploads: pending }),
    }).catch(() => null);
    setSaving(false);
    const result = await response?.json().catch(() => null);
    if (!response || !response.ok) {
      setStatus({
        kind: "error",
        text: result?.error ?? "Kaydedilemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.",
        details: result?.details,
      });
      return;
    }
    setSavedData(data);
    setPending([]);
    setStatus(
      result.mode === "github"
        ? {
            kind: "ok",
            text: "Kaydedildi. Site yeniden yayınlanıyor; değişiklikler 1–3 dakika içinde canlıda görünür.",
            link: result.commitUrl ?? undefined,
          }
        : { kind: "ok", text: "Kaydedildi." }
    );
  }

  useEffect(() => {
    saveRef.current = save;
  });

  function discard() {
    if (!window.confirm("Kaydedilmemiş değişiklikler silinsin mi?")) return;
    setData(savedData);
    setPending([]);
    setStatus(null);
  }

  async function logout() {
    if (dirty && !window.confirm("Kaydedilmemiş değişiklikler var. Yine de çıkılsın mı?")) return;
    await fetch("/api/admin/logout", { method: "POST" });
    router.refresh();
  }

  const activeTab = TABS.find((t) => t.key === tab)!;
  const tabData = (data as Record<string, Json>)[tab];

  return (
    <div className="pt-16 lg:pt-20 pb-32 bg-[#F7E5D0] text-[#0C0C0C] min-h-screen">
      {/* Toolbar */}
      <div className="sticky top-16 lg:top-20 z-30 bg-white/95 backdrop-blur border-b border-[#DBCBB9]">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
          <h1 className="font-serif-title text-lg text-[#0C0C0C] mr-auto">İçerik Editörü</h1>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 text-xs text-[#6A635B] hover:text-[#0C0C0C] px-2 py-2"
          >
            <LogOut size={14} /> Çıkış
          </button>
        </div>
        <div className="max-w-5xl mx-auto px-4 pb-2 flex gap-1.5 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "whitespace-nowrap px-3 py-1.5 text-xs font-mono rounded-sm border",
                tab === t.key
                  ? "bg-[#0C0C0C] text-white border-[#0C0C0C]"
                  : "bg-white text-[#6A635B] border-[#DBCBB9] hover:text-[#0C0C0C]"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-6 space-y-4">
        {mode === "unconfigured" && (
          <Notice kind="error" text="Kaydetme kapalı: sunucuda GITHUB_TOKEN ayarlanmamış. Kurulum adımları README dosyasında." />
        )}
        {weakPassword && (
          <Notice kind="error" text="Güvenlik: editör şifresi (ADMIN_PASSWORD) 16 karakterden kısa. Vercel → Settings → Environment Variables bölümünden daha uzun bir şifre verin; değiştirince tüm açık oturumlar kapanır." />
        )}
        {status?.kind === "error" && <Notice {...status} />}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6A635B]">
          <p>
            Metinlerde <strong>**kalın**</strong> ve <em>*italik*</em> yazabilirsiniz. Yüklenen fotoğraflar
            otomatik küçültülür ve sıkıştırılır.
          </p>
          <a
            href={activeTab.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#720000] font-semibold hover:underline"
          >
            Sayfayı aç <ExternalLink size={12} />
          </a>
        </div>

        {SECTIONED_TABS.has(tab) ? (
          Object.entries(tabData as Record<string, Json>).map(([section, value]) => (
            <details key={section} className="bg-white border border-[#DBCBB9] rounded-sm shadow-sm group" open={section === "hero"}>
              <summary className="cursor-pointer select-none px-5 py-4 font-serif-title text-base text-[#0C0C0C] flex items-center justify-between">
                {SECTION_LABELS[section] ?? labelFor(section)}
                <span className="text-xs font-mono text-[#8D8378] group-open:hidden">düzenle</span>
              </summary>
              <div className="px-5 pb-5 border-t border-[#DBCBB9] pt-4">
                <FieldGroup value={value} path={[tab, section]} ctx={ctx} />
              </div>
            </details>
          ))
        ) : (
          <div className="bg-white border border-[#DBCBB9] rounded-sm shadow-sm p-5">
            <FieldGroup value={tabData} path={[tab]} ctx={ctx} />
          </div>
        )}
      </div>

      <SaveBar
        changes={changes}
        saving={saving}
        canSave={canSave}
        unconfigured={mode === "unconfigured"}
        status={status}
        onSave={save}
        onDiscard={discard}
      />
    </div>
  );
}

// Always visible at the bottom of the screen, so saving never needs scrolling.
function SaveBar({
  changes, saving, canSave, unconfigured, status, onSave, onDiscard,
}: {
  changes: number;
  saving: boolean;
  canSave: boolean;
  unconfigured: boolean;
  status: { kind: "ok" | "error" | "info"; text: string; link?: string } | null;
  onSave: () => void;
  onDiscard: () => void;
}) {
  let tone: "idle" | "dirty" | "ok" | "error" = "idle";
  let message = "Tüm değişiklikler kaydedildi.";
  if (unconfigured) {
    tone = "error";
    message = "Kaydetme kapalı: Vercel'de GITHUB_TOKEN ayarlı değil.";
  } else if (saving) {
    tone = "dirty";
    message = "Kaydediliyor…";
  } else if (status?.kind === "error") {
    tone = "error";
    message = status.text;
  } else if (changes > 0) {
    tone = "dirty";
    message = `${changes} kaydedilmemiş değişiklik`;
  } else if (status?.kind === "ok") {
    tone = "ok";
    message = status.text;
  }

  return (
    <div
      role="region"
      aria-label="Kaydet"
      className={cn(
        "fixed bottom-0 inset-x-0 z-40 border-t shadow-[0_-6px_20px_rgba(12,12,12,0.12)] pb-[env(safe-area-inset-bottom)]",
        tone === "dirty" ? "bg-[#0C0C0C] border-[#352F2F]" : "bg-white border-[#DBCBB9]"
      )}
    >
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
        <div
          aria-live="polite"
          className={cn(
            "flex-1 min-w-0 flex items-center gap-2 text-sm",
            tone === "dirty" && "text-white",
            tone === "ok" && "text-green-800",
            tone === "error" && "text-red-800",
            tone === "idle" && "text-[#6A635B]"
          )}
        >
          {saving ? (
            <Loader2 size={16} className="animate-spin flex-shrink-0" />
          ) : tone === "error" ? (
            <AlertCircle size={16} className="flex-shrink-0" />
          ) : tone === "dirty" ? (
            <span className="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0" />
          ) : (
            <CheckCircle2 size={16} className="flex-shrink-0 text-green-700" />
          )}
          <span className="line-clamp-2">
            {message}
            {tone === "ok" && status?.link && (
              <>
                {" "}
                <a href={status.link} target="_blank" rel="noopener noreferrer" className="underline whitespace-nowrap">
                  GitHub&apos;da gör
                </a>
              </>
            )}
          </span>
        </div>
        {changes > 0 && !saving && (
          <button
            type="button"
            onClick={onDiscard}
            title="Değişiklikleri geri al"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#BCAF9F] hover:text-white px-2 py-2.5"
          >
            <RotateCcw size={14} /> <span className="hidden sm:inline">Geri al</span>
          </button>
        )}
        <button
          type="button"
          onClick={onSave}
          disabled={!canSave}
          title="Kaydet (Ctrl+S)"
          className={cn(
            "inline-flex items-center gap-2 text-sm font-semibold px-5 py-2.5 rounded-sm flex-shrink-0 transition-colors",
            canSave
              ? "bg-[#720000] text-white hover:bg-[#5A0000]"
              : "bg-[#F7E5D0] text-[#8D8378] cursor-not-allowed"
          )}
        >
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          {saving ? "Kaydediliyor" : "Kaydet"}
        </button>
      </div>
    </div>
  );
}

function Notice({ kind, text, details, link }: { kind: "ok" | "error" | "info"; text: string; details?: string[]; link?: string }) {
  return (
    <div
      className={cn(
        "rounded-sm border px-4 py-3 text-sm",
        kind === "ok" && "bg-green-50 border-green-200 text-green-900",
        kind === "error" && "bg-red-50 border-red-200 text-red-900",
        kind === "info" && "bg-white border-[#DBCBB9] text-[#374151]"
      )}
    >
      <p>{text}</p>
      {link && (
        <a href={link} target="_blank" rel="noopener noreferrer" className="text-xs underline">
          Değişikliği GitHub&apos;da gör
        </a>
      )}
      {details && details.length > 0 && (
        <ul className="mt-2 list-disc pl-5 text-xs font-mono space-y-0.5">
          {details.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FieldGroup({ value, path, ctx }: { value: Json; path: Path; ctx: EditorContext }) {
  if (Array.isArray(value)) return <ListField items={value} path={path} ctx={ctx} />;
  if (value && typeof value === "object") {
    return (
      <div className="space-y-4">
        {Object.entries(value)
          .filter(([key]) => !HIDDEN_KEYS.has(key))
          .map(([key, child]) => (
            <Field key={key} name={key} value={child} path={[...path, key]} ctx={ctx} />
          ))}
      </div>
    );
  }
  return <Field name={path[path.length - 1]} value={value} path={path} ctx={ctx} />;
}

function Field({ name, value, path, ctx }: { name: string | number; value: Json; path: Path; ctx: EditorContext }) {
  const label = labelFor(name);

  if (Array.isArray(value) || (value && typeof value === "object")) {
    return (
      <fieldset className="border border-[#DBCBB9] rounded-sm p-4">
        <legend className="px-1.5 text-xs font-mono uppercase tracking-wider text-[#720000]">{label}</legend>
        <FieldGroup value={value} path={path} ctx={ctx} />
      </fieldset>
    );
  }

  if (typeof value === "boolean") {
    return (
      <label className="flex items-center gap-2 text-sm text-[#374151]">
        <input type="checkbox" checked={value} onChange={(e) => ctx.update(path, e.target.checked)} />
        {label}
      </label>
    );
  }

  if (typeof value === "number") {
    return (
      <label className="block">
        <span className="block text-xs font-semibold text-[#0C0C0C] mb-1">{label}</span>
        <input
          type="number"
          value={value}
          onChange={(e) => ctx.update(path, e.target.value === "" ? 0 : Number(e.target.value))}
          className="w-40 border border-[#DBCBB9] rounded-sm px-3 py-2 text-sm focus:border-[#720000] outline-none"
        />
      </label>
    );
  }

  if (isImageKey(name)) {
    return isTeamMemberPath(path)
      ? <ImageField label="Profil fotoğrafı" value={value ?? ""} path={path} ctx={ctx} profile />
      : <ImageField label={label} value={value ?? ""} path={path} ctx={ctx} />;
  }

  const text = value ?? "";
  if (typeof name === "string" && isTeamMemberPath(path) && (TEAM_CONTACT_KEYS as string[]).includes(name)) {
    const key = name as TeamContactKey;
    const field = CONTACT_FIELDS[key];
    const problem = teamContactError(key, text);
    return (
      <label className="block">
        <span className="block text-xs font-semibold text-[#0C0C0C] mb-1">
          {label} <span className="font-normal text-[#8D8378]">(isteğe bağlı)</span>
        </span>
        <input
          type={field.type}
          inputMode={key === "phone" ? "tel" : key === "email" ? "email" : undefined}
          autoComplete="off"
          spellCheck={false}
          maxLength={200}
          value={text}
          placeholder={field.placeholder}
          aria-invalid={problem ? true : undefined}
          onChange={(e) => ctx.update(path, e.target.value)}
          className={cn(
            "w-full border rounded-sm px-3 py-2 text-sm bg-white text-[#0C0C0C] placeholder:text-[#8D8378] outline-none",
            problem ? "border-red-600 focus:border-red-700" : "border-[#DBCBB9] focus:border-[#720000]"
          )}
        />
        {problem ? (
          <span className="block mt-1 text-xs text-red-700">{problem.charAt(0).toUpperCase() + problem.slice(1)}.</span>
        ) : field.hint ? (
          <span className="block mt-1 text-[11px] text-[#8D8378]">{field.hint}</span>
        ) : null}
      </label>
    );
  }
  const options = ENUM_OPTIONS[schemaPath(path)];
  if (options) {
    return (
      <label className="block">
        <span className="block text-xs font-semibold text-[#0C0C0C] mb-1">{label}</span>
        <select
          value={text}
          onChange={(e) => ctx.update(path, e.target.value)}
          className="border border-[#DBCBB9] rounded-sm px-3 py-2 text-sm bg-white focus:border-[#720000] outline-none"
        >
          {options.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      </label>
    );
  }

  const long = text.length > 70 || (typeof name === "string" && LONG_TEXT_KEYS.has(name)) || typeof name === "number";
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-[#0C0C0C] mb-1">{label}</span>
      {long ? (
        <textarea
          value={text}
          rows={Math.min(10, Math.max(2, Math.ceil(text.length / 90) + 1))}
          onChange={(e) => ctx.update(path, e.target.value)}
          className="w-full border border-[#DBCBB9] rounded-sm px-3 py-2 text-sm leading-relaxed focus:border-[#720000] outline-none"
        />
      ) : (
        <input
          type="text"
          value={text}
          onChange={(e) => ctx.update(path, e.target.value)}
          className="w-full border border-[#DBCBB9] rounded-sm px-3 py-2 text-sm focus:border-[#720000] outline-none"
        />
      )}
    </label>
  );
}

function ListField({ items, path, ctx }: { items: Json[]; path: Path; ctx: EditorContext }) {
  const move = (from: number, to: number) => {
    const copy = [...items];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    ctx.update(path, copy);
  };
  const remove = (index: number) => {
    if (!window.confirm("Bu öğe silinsin mi?")) return;
    ctx.update(path, items.filter((_, i) => i !== index));
  };
  const add = () => ctx.update(path, [...items, blankItem(items, OPTIONAL_IMAGE_LISTS.has(schemaPath(path)))]);

  return (
    <div className="space-y-3">
      {items.map((item, index) => {
        const isObject = item !== null && typeof item === "object" && !Array.isArray(item);
        const summaryKey = isObject ? SUMMARY_KEYS.find((k) => {
          const v = (item as Record<string, Json>)[k];
          return typeof v === "string" && v.trim() !== "";
        }) : undefined;
        const summary = summaryKey ? String((item as Record<string, Json>)[summaryKey]) : "";
        const controls = (
          <div className="flex items-center gap-1 flex-shrink-0">
            <IconButton title="Yukarı taşı" disabled={index === 0} onClick={() => move(index, index - 1)}>
              <ArrowUp size={13} />
            </IconButton>
            <IconButton title="Aşağı taşı" disabled={index === items.length - 1} onClick={() => move(index, index + 1)}>
              <ArrowDown size={13} />
            </IconButton>
            <IconButton title="Sil" onClick={() => remove(index)} danger>
              <Trash2 size={13} />
            </IconButton>
          </div>
        );

        if (!isObject) {
          return (
            <div key={index} className="flex items-start gap-2">
              <div className="flex-1">
                <Field name={index} value={item} path={[...path, index]} ctx={ctx} />
              </div>
              <div className="pt-5">{controls}</div>
            </div>
          );
        }

        return (
          <details key={index} className="border border-[#DBCBB9] rounded-sm bg-[#FBFAF4]">
            <summary className="cursor-pointer select-none px-3 py-2.5 flex items-center justify-between gap-3">
              <span className="text-sm text-[#0C0C0C] truncate">
                <span className="font-mono text-xs text-[#8D8378] mr-2">{index + 1}.</span>
                {summary || "(başlıksız)"}
              </span>
              {controls}
            </summary>
            <div className="p-4 border-t border-[#DBCBB9]">
              <FieldGroup value={item} path={[...path, index]} ctx={ctx} />
            </div>
          </details>
        );
      })}
      <button
        type="button"
        onClick={add}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#720000] border border-dashed border-[#720000]/50 rounded-sm px-3 py-2 hover:bg-[#720000]/5"
      >
        <Plus size={13} /> Yeni ekle
      </button>
    </div>
  );
}

function IconButton({
  children, title, onClick, disabled, danger,
}: { children: React.ReactNode; title: string; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={(e) => {
        e.preventDefault();
        onClick();
      }}
      className={cn(
        "w-7 h-7 inline-flex items-center justify-center rounded-sm border border-[#DBCBB9] bg-white disabled:opacity-30",
        danger ? "text-red-700 hover:bg-red-50" : "text-[#6A635B] hover:text-[#0C0C0C]"
      )}
    >
      {children}
    </button>
  );
}

function ImageField({
  label, value, path, ctx, profile = false,
}: { label: string; value: string; path: Path; ctx: EditorContext; profile?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const preview = ctx.previews[value] ?? value;

  async function upload(file: File) {
    setBusy(true);
    setError("");
    try {
      const compressed = await compressImage(file, profile);
      const form = new FormData();
      form.append("file", compressed, file.name);
      const response = await fetch("/api/admin/upload", { method: "POST", body: form });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Yükleme başarısız.");
      ctx.onUploaded(result.src, URL.createObjectURL(compressed), result.pending);
      ctx.update(path, result.src);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Yükleme başarısız.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
      <span className="block text-xs font-semibold text-[#0C0C0C] mb-1">{label}</span>
      <div className="flex flex-col sm:flex-row gap-3">
        <div
          className={cn(
            "bg-[#0C0C0C] overflow-hidden flex-shrink-0",
            profile ? "w-28 h-28 rounded-full" : "w-full sm:w-48 aspect-[16/10] rounded-sm"
          )}
        >
          {preview && (
            // A plain <img> previews new uploads before they are published.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="w-full h-full object-cover" loading="lazy" />
          )}
        </div>
        <div className="flex-1 space-y-2">
          <button
            type="button"
            disabled={busy || !ctx.uploadsEnabled}
            onClick={() => input.current?.click()}
            className="inline-flex items-center gap-2 bg-[#0C0C0C] text-white text-xs font-semibold px-3 py-2 rounded-sm disabled:opacity-40"
          >
            <ImageUp size={14} /> {busy ? "Yükleniyor…" : "Yeni fotoğraf yükle"}
          </button>
          {profile && value && (
            <button
              type="button"
              onClick={() => ctx.update(path, "")}
              className="ml-2 inline-flex items-center gap-2 border border-[#DBCBB9] bg-white text-red-700 text-xs font-semibold px-3 py-2 rounded-sm hover:bg-red-50"
            >
              <Trash2 size={14} /> Fotoğrafı kaldır
            </button>
          )}
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
          />
          <input
            type="text"
            value={value}
            onChange={(e) => ctx.update(path, e.target.value)}
            placeholder="/uploads/... veya https://images.unsplash.com/..."
            className="w-full border border-[#DBCBB9] rounded-sm px-3 py-1.5 text-xs font-mono text-[#6A635B] focus:border-[#720000] outline-none"
          />
          <p className="text-[11px] text-[#8D8378]">
            {profile
              ? "JPG, PNG veya WebP. Fotoğraf kare kırpılır ve sitede yuvarlak gösterilir. Boş kalırsa baş harfler görünür."
              : "Bilgisayarınızdan veya telefonunuzdan yükleyin ya da bir Unsplash adresi yapıştırın."}
          </p>
          {error && <p className="text-xs text-red-700">{error}</p>}
        </div>
      </div>
    </div>
  );
}
