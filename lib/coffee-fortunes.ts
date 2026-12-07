// ============================================================
// Turkish coffee fortune ("kahve falı") for the home page.
// Each fortune is a shape that shows up in the coffee grounds, the
// way a real reader finds a bird or a key in the cup, plus a short,
// cheerful reading about the congress, Antalya and the delegates.
// Shapes are SVG paths in a 100×100 box, filled with the even-odd
// rule (so rings and eyes can have holes).
// ============================================================

export type Lang = "en" | "tr";

export type Fortune = {
  id: string;
  shape: string;
  name: Record<Lang, string>;
  text: Record<Lang, string>;
};

function star(cx: number, cy: number, outer: number, inner: number, points: number) {
  let d = "";
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    d += `${i === 0 ? "M" : "L"}${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)} `;
  }
  return d + "Z";
}

function sun() {
  let d = "M32 50a18 18 0 1 0 36 0a18 18 0 1 0 -36 0Z ";
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const p = (r: number, off: number) => {
      const x = 50 + r * Math.cos(a + off);
      const y = 50 + r * Math.sin(a + off);
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    };
    d += `M${p(25, -0.16)} L${p(44, 0)} L${p(25, 0.16)} Z `;
  }
  return d;
}

export const fortunes: Fortune[] = [
  {
    id: "bird",
    shape: "M6 54C20 32 38 31 50 48C62 31 80 32 94 54C80 45 63 46 50 62C37 46 20 45 6 54Z",
    name: { en: "a bird", tr: "bir kuş" },
    text: {
      en: "Good news is flying your way. Probably a visa approval, maybe a window seat to Antalya.",
      tr: "Sana doğru güzel bir haber uçuyor. Büyük ihtimalle vize onayı, belki de Antalya uçağında cam kenarı.",
    },
  },
  {
    id: "fish",
    shape: "M10 50C24 28 56 26 72 45L92 28L87 50L92 72L72 55C56 74 24 72 10 50Z M24 46a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z",
    name: { en: "a fish", tr: "bir balık" },
    text: {
      en: "A fish means plenty. Plenty of new friends, plenty of ideas, and seconds at the Turkish breakfast.",
      tr: "Balık bolluk demek. Bol bol yeni arkadaş, bol bol fikir ve kahvaltıda ikinci tabak.",
    },
  },
  {
    id: "key",
    shape:
      "M8 50a17 17 0 1 0 34 0a17 17 0 1 0 -34 0Z M18 50a7 7 0 1 0 14 0a7 7 0 1 0 -14 0Z M42.5 45H92V55H86V66H77V55H71V63H62V55H42.5Z",
    name: { en: "a key", tr: "bir anahtar" },
    text: {
      en: "A door is about to open. The session you almost skipped will change your next term.",
      tr: "Bir kapı açılmak üzere. Neredeyse kaçıracağın o oturum, bir sonraki dönemini değiştirecek.",
    },
  },
  {
    id: "heart",
    shape: "M50 86C20 64 9 47 13 32C17 17 38 13 50 30C62 13 83 17 87 32C91 47 80 64 50 86Z",
    name: { en: "a heart", tr: "bir kalp" },
    text: {
      en: "Someone from another country is about to become your favourite roommate. Share your lokum.",
      tr: "Başka bir ülkeden biri en sevdiğin oda arkadaşın olmak üzere. Lokumunu paylaş.",
    },
  },
  {
    id: "tulip",
    shape:
      "M50 57C35 57 29 44 31 25L40 34L50 17L60 34L69 25C71 44 65 57 50 57Z M47.5 56H52.5V92H47.5Z M49 82C38 80 30 71 28 60C39 62 46 69 49 77Z M51 76C54 68 61 63 71 62C70 72 62 78 51 80Z",
    name: { en: "a tulip", tr: "bir lale" },
    text: {
      en: "You will bloom on stage. Your question at the plenary gets the loudest applause.",
      tr: "Sahnede çiçek açacaksın. Genel kurulda sorduğun soru en büyük alkışı alacak.",
    },
  },
  {
    id: "mountain",
    shape: "M3 84L33 34L45 50L62 20L97 84Z",
    name: { en: "mountains", tr: "dağlar" },
    text: {
      en: "Big goals ahead, like the Taurus Mountains. Slow and steady, and the view from the top is worth it.",
      tr: "Önünde Toroslar gibi büyük hedefler var. Yavaş ama emin adımlarla, zirvedeki manzara her şeye değer.",
    },
  },
  {
    id: "ship",
    shape: "M8 64H92L79 82H21Z M49 60V12L80 58Z M45 60V24L21 58Z",
    name: { en: "a boat", tr: "bir tekne" },
    text: {
      en: "A sunset boat trip is in your cup. Your LC's next big idea starts on that deck.",
      tr: "Fincanında gün batımında bir tekne turu var. Komitenin bir sonraki büyük fikri o güvertede doğacak.",
    },
  },
  {
    id: "sun",
    shape: sun(),
    name: { en: "the sun", tr: "güneş" },
    text: {
      en: "Antalya has 300 sunny days a year. Your forecast: warm, bright and a little sunburnt. Pack sunscreen.",
      tr: "Antalya'da yılda 300 gün güneş var. Senin hava durumun: sıcak, parlak ve biraz güneş yanığı. Kremini unutma.",
    },
  },
  {
    id: "star",
    shape: star(50, 52, 42, 18, 5),
    name: { en: "a star", tr: "bir yıldız" },
    text: {
      en: "You'll be the one everyone remembers from the energizer. Practise your moves.",
      tr: "Enerjizerden herkesin hatırlayacağı kişi sen olacaksın. Danslarını şimdiden çalış.",
    },
  },
  {
    id: "eye",
    shape:
      "M6 50C27 22 73 22 94 50C73 78 27 78 6 50Z M36 50a14 14 0 1 0 28 0a14 14 0 1 0 -28 0Z M44 50a6 6 0 1 0 12 0a6 6 0 1 0 -12 0Z",
    name: { en: "an evil eye", tr: "bir nazar boncuğu" },
    text: {
      en: "Someone is a little jealous of your delegate pass. Don't worry, the nazar has you covered.",
      tr: "Birileri delege kartını biraz kıskanıyor. Merak etme, nazar boncuğu seni koruyor.",
    },
  },
  {
    id: "crown",
    shape: "M14 72L9 30L30 50L50 20L70 50L91 30L86 72Z M14 78H86V88H14Z",
    name: { en: "a crown", tr: "bir taç" },
    text: {
      en: "Leadership is written in the grounds. Next time, you're the one on stage.",
      tr: "Telvede liderlik yazıyor. Bir dahaki sefere sahnedeki sen olacaksın.",
    },
  },
  {
    id: "plane",
    shape:
      "M50 6C54 6 55.5 13 55.5 22V39L92 58V67L55.5 56V75L67 84V91L50 86L33 91V84L44.5 75V56L8 67V58L44.5 39V22C44.5 13 46 6 50 6Z",
    name: { en: "a plane", tr: "bir uçak" },
    text: {
      en: "A journey is close. Next stop AYT, and after that, the whole of Europe in one hall.",
      tr: "Yolculuk yakın. İlk durak AYT, sonrası bütün Avrupa tek bir salonda.",
    },
  },
  {
    id: "lokum",
    shape: "M18 52H46V80H18Z M54 52H82V80H54Z M36 18H64V46H36Z",
    name: { en: "three little squares", tr: "üç küçük kare" },
    text: {
      en: "That's lokum. Sweet days are coming. Share the box with your whole delegation.",
      tr: "Bu lokum. Tatlı günler geliyor. Kutuyu bütün delegasyonunla paylaş.",
    },
  },
  {
    id: "road",
    shape: "M44 94C40 70 66 64 60 46C55 32 34 34 38 18L46 6L56 8L50 18C46 30 68 32 70 48C73 68 50 72 56 94Z",
    name: { en: "a winding road", tr: "kıvrımlı bir yol" },
    text: {
      en: "A long road ends at the Mediterranean. Every connection on the way is part of the trip.",
      tr: "Uzun bir yol Akdeniz'de bitiyor. Yoldaki her aktarma da yolculuğun bir parçası.",
    },
  },
];

export const coffeeCopy = {
  title: { en: "Read your coffee cup", tr: "Kahve falın" },
  intro: {
    en: "Make a wish and stir the cup with your finger. Then we turn it over and read the grounds, Turkish style.",
    tr: "Bir dilek tut ve fincanı parmağınla karıştır. Sonra ters çevirip telveye bakacağız, tam Türk usulü.",
  },
  hint: { en: "Stir in circles", tr: "Daire çizerek karıştır" },
  stirForMe: { en: "Stir for me", tr: "Benim için karıştır" },
  stirred: { en: "stirred", tr: "karıştı" },
  flipping: { en: "Turning the cup over…", tr: "Fincan kapatılıyor…" },
  cooling: { en: "Letting it cool…", tr: "Soğuması bekleniyor…" },
  inYourCup: { en: "In your cup:", tr: "Fincanında:" },
  again: { en: "Read another cup", tr: "Bir fincan daha" },
  note: {
    en: "Just for fun. Our cups only hold good news.",
    tr: "Eğlencesine. Bizim fincanlardan sadece güzel haber çıkar.",
  },
  cupLabel: {
    en: "Coffee cup. Drag in circles to stir it.",
    tr: "Kahve fincanı. Karıştırmak için daire çizerek sürükle.",
  },
  stamp: { en: "Kütahya porcelain", tr: "Kütahya porseleni" },
} satisfies Record<string, Record<Lang, string>>;
