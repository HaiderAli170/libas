/**
 * Markets: one codebase, several storefronts. Each market has its own catalogue, currency,
 * cities, payments, couriers and copy. Shoppers pick a market + language (saved in localStorage,
 * or set by link: /?market=sa&lang=ar). Switching reloads the page so every component, the
 * persisted store and the translator start clean.
 */
import type { Category, Gender, PaymentMethod } from "./types";

export type Market = "pk" | "sa";
export type Lang = "en" | "ar";
export interface Prefs {
  market: Market;
  lang: Lang;
}

export interface MarketConfig {
  code: Market;
  name: string;
  flag: string;
  currency: "PKR" | "SAR";
  /** zustand persist key for this market's data */
  storageKey: string;
  langs: Lang[];
  cities: string[];
  majorCities: string[];
  regions: string[];
  regionLabel: string;
  defaultCity: string;
  defaultRegion: string;
  phone: { re: RegExp; hint: string; example: string };
  payments: PaymentMethod[];
  wallets: PaymentMethod[];
  couriers: string[];
  /** price filter buckets: [param, label] */
  priceBuckets: [string, string][];
  menu: { label: string; href: string; gender?: Gender; cats?: Category[] }[];
  /** top-level category shortcut in header/footer */
  feature: { label: string; href: string };
  searchHint: string;
  /** Popular searches shown in the search overlay. */
  trending: string[];
  /** Product slugs the try-on studio opens with: ones whose photos make the cleanest cut-out. */
  tryOnDemo?: Partial<Record<Gender, string>>;
  vatNote?: string;
  home: {
    eyebrow: string;
    title: string;
    body: string;
    picks: [Category, Gender | undefined][];
    marquee: string[];
    tiles: { cat: Category; gender?: Gender; title: string; span: string }[];
    banner: { eyebrow: string; title: string; body: string; cat: Category; gender: Gender; cta: string };
    lovedAcross: string;
    testimonials: [string, string][];
    stats: [number, string, string][];
  };
  footer: { blurb: string; hours: string; company: string; badges: string[]; perks: [string, string][] };
  shippingNote: string;
  bankDetails: string;
}

const PK: MarketConfig = {
  code: "pk",
  name: "Pakistan",
  flag: "🇵🇰",
  currency: "PKR",
  storageKey: "libaas-store-v2",
  langs: ["en"],
  cities: ["Karachi", "Lahore", "Islamabad", "Rawalpindi", "Faisalabad", "Multan", "Peshawar", "Quetta", "Sialkot", "Hyderabad", "Gujranwala", "Bahawalpur", "Sargodha", "Abbottabad", "Sukkur", "Mardan", "Other"],
  majorCities: ["Karachi", "Lahore", "Islamabad", "Rawalpindi"],
  regions: ["Punjab", "Sindh", "Khyber Pakhtunkhwa", "Balochistan", "Islamabad Capital Territory", "Gilgit-Baltistan", "Azad Kashmir"],
  regionLabel: "Province",
  defaultCity: "Lahore",
  defaultRegion: "Punjab",
  phone: { re: /^(\+92|0)?3\d{9}$/, hint: "Enter a valid Pakistani mobile number, e.g. 0300 1234567", example: "03xx xxxxxxx" },
  payments: ["cod", "card", "jazzcash", "easypaisa", "bank"],
  wallets: ["jazzcash", "easypaisa"],
  couriers: ["TCS", "Leopards", "M&P", "PostEx", "Trax", "BlueEx"],
  priceBuckets: [
    ["0-2999", "Under Rs 3,000"],
    ["3000-5999", "Rs 3,000 – 5,999"],
    ["6000-9999", "Rs 6,000 – 9,999"],
    ["10000-999999", "Rs 10,000+"],
  ],
  menu: [
    { label: "Women", href: "/shop?gender=women", gender: "women", cats: ["unstitched", "shalwar-kameez", "kurta", "dresses", "co-ords", "t-shirts", "jeans"] },
    { label: "Men", href: "/shop?gender=men", gender: "men", cats: ["shalwar-kameez", "kurta", "t-shirts", "shirts", "suits", "jeans", "unstitched"] },
    { label: "Unstitched", href: "/shop?category=unstitched" },
    { label: "New In", href: "/shop?collection=new" },
    { label: "Sale", href: "/shop?collection=sale" },
  ],
  feature: { label: "Unstitched", href: "/shop?category=unstitched" },
  searchHint: "Search lawn, kurta, jeans…",
  trending: ["lawn 3 piece", "white kurta", "embroidered", "jeans", "wedding", "khaddar"],
  home: {
    eyebrow: "Winter & Festive 2026",
    title: "Wear the\nmoment.",
    body: "Hand-finished shalwar kameez, unstitched lawn, everyday tees and tailored suits. Now with a virtual fitting room: see it on you before it's yours.",
    picks: [["unstitched", "women"], ["shalwar-kameez", "men"], ["dresses", undefined]],
    marquee: ["Unstitched Lawn", "Shalwar Kameez", "Kurtas", "Prince Coats", "Denim", "Festive Edit", "Co-ords", "Essentials"],
    tiles: [
      { cat: "unstitched", gender: "women", title: "Unstitched", span: "md:col-span-2 md:row-span-2" },
      { cat: "shalwar-kameez", gender: "men", title: "Men's Shalwar Kameez", span: "" },
      { cat: "dresses", gender: "women", title: "Dresses & Frocks", span: "" },
      { cat: "suits", gender: "men", title: "Suits & Prince Coats", span: "" },
      { cat: "jeans", title: "Denim", span: "" },
    ],
    banner: { eyebrow: "Unstitched · Summer Lawn 26", title: "Gulnar. Prints that bloom.", body: "3-piece lawn with chiffon dupatta. Add our tailoring service and get it stitched to your measurements in 7 days.", cat: "unstitched", gender: "women", cta: "Explore unstitched" },
    lovedAcross: "Loved across Pakistan",
    testimonials: [
      ["The try-on is genius. I checked three colours before ordering, and the lawn suit looked exactly as it did on screen.", "Mahnoor S., Lahore"],
      ["Ordered on Monday, COD delivered in Multan by Wednesday. Stitching quality is top class.", "Hamza R., Multan"],
      ["Finally a Pakistani store with a smooth checkout. JazzCash payment took ten seconds.", "Ayesha K., Karachi"],
      ["Bought a prince coat for my barat. The fit guide was spot on.", "Usman T., Islamabad"],
      ["Exchanges were effortless. Customer care on WhatsApp replied within minutes.", "Hira S., Faisalabad"],
    ],
    stats: [[250, "k+", "Happy customers"], [120, "+", "Cities delivered"]],
  },
  footer: {
    blurb: "Contemporary Pakistani wear for men and women. Designed in Lahore, delivered across Pakistan and worldwide.",
    hours: "Mon–Sat, 10am – 8pm PKT",
    company: "LIBAAS (Pvt) Ltd",
    badges: ["Visa", "Mastercard", "JazzCash", "Easypaisa", "COD", "UnionPay"],
    perks: [["Nationwide delivery", "Free over {free}"], ["Cash on Delivery", "Pay when it arrives"], ["7-day exchanges", "Hassle-free returns"], ["Secure payments", "Cards, JazzCash, Easypaisa"]],
  },
  shippingNote: "Free delivery on orders over Rs 5,000. Standard delivery 2–5 working days nationwide via TCS, Leopards and PostEx. Exchanges within 7 days of delivery for unworn items with tags.",
  bankDetails: "LIBAAS (Pvt) Ltd, Meezan Bank, IBAN PK00 MEZN 0000 0000 0000 0000",
};

const SA: MarketConfig = {
  code: "sa",
  name: "Saudi Arabia",
  flag: "🇸🇦",
  currency: "SAR",
  storageKey: "libaas-store-sa-v1",
  langs: ["ar", "en"],
  cities: ["Riyadh", "Jeddah", "Makkah", "Madinah", "Dammam", "Khobar", "Dhahran", "Taif", "Tabuk", "Abha", "Khamis Mushait", "Buraydah", "Hail", "Al Ahsa", "Jazan", "Najran", "Yanbu", "Jubail", "Al Baha", "Other"],
  majorCities: ["Riyadh", "Jeddah", "Makkah", "Madinah", "Dammam", "Khobar"],
  regions: ["Riyadh", "Makkah", "Madinah", "Eastern Province", "Qassim", "Asir", "Tabuk", "Hail", "Northern Borders", "Jazan", "Najran", "Al Baha", "Al Jouf"],
  regionLabel: "Region",
  defaultCity: "Madinah",
  defaultRegion: "Madinah",
  phone: { re: /^(\+966|00966|966|0)?5\d{8}$/, hint: "Enter a valid Saudi mobile number, e.g. 05X XXX XXXX", example: "05X XXX XXXX" },
  payments: ["mada", "applepay", "card", "stcpay", "tabby", "tamara", "cod", "bank"],
  wallets: ["stcpay"],
  couriers: ["Aramex", "SMSA", "SPL", "J&T Express", "Naqel"],
  priceBuckets: [
    ["0-199", "Under SAR 200"],
    ["200-399", "SAR 200 – 399"],
    ["400-799", "SAR 400 – 799"],
    ["800-999999", "SAR 800+"],
  ],
  menu: [
    { label: "Women", href: "/shop?gender=women", gender: "women", cats: ["abayas", "kaftans"] },
    { label: "Men", href: "/shop?gender=men", gender: "men", cats: ["thobes", "bisht", "shemagh", "kaftans"] },
    { label: "Abayas", href: "/shop?category=abayas" },
    { label: "New In", href: "/shop?collection=new" },
    { label: "Sale", href: "/shop?collection=sale" },
  ],
  feature: { label: "Abayas", href: "/shop?category=abayas" },
  searchHint: "Search abaya, thobe, shemagh…",
  trending: ["black abaya", "white thobe", "bisht", "shemagh", "kaftan", "eid"],
  tryOnDemo: { women: "gold-trim-evening-abaya", men: "sky-blue-summer-thobe" },
  vatNote: "Prices include 15% VAT",
  home: {
    eyebrow: "Ramadan & Eid 2027",
    title: "Elegance,\nyour way.",
    body: "Abayas, thobes, bishts and kaftans, tailored with care. Now with a virtual fitting room: see it on you before you buy.",
    picks: [["abayas", "women"], ["thobes", "men"], ["kaftans", "women"]],
    marquee: ["Abayas", "Thobes", "Bisht", "Shemagh", "Kaftans", "Eid Edit", "Embroidered", "Essentials"],
    tiles: [
      { cat: "abayas", gender: "women", title: "Abayas", span: "md:col-span-2 md:row-span-2" },
      { cat: "thobes", gender: "men", title: "Thobes", span: "" },
      { cat: "kaftans", gender: "women", title: "Kaftans & Jalabiyas", span: "" },
      { cat: "bisht", gender: "men", title: "Bisht", span: "" },
      { cat: "shemagh", gender: "men", title: "Shemagh & Ghutra", span: "" },
    ],
    banner: { eyebrow: "Abayas · Eid Collection", title: "Noor. Crafted in black and gold.", body: "Open abayas in premium crepe and nida, finished with hand embroidery. Free hemming to your height.", cat: "abayas", gender: "women", cta: "Explore abayas" },
    lovedAcross: "Loved across the Kingdom",
    testimonials: [
      ["The try-on is amazing. I saw the abaya on me before ordering and the fit was perfect.", "Noura A., Riyadh"],
      ["Ordered a thobe on Sunday and it arrived in Madinah on Monday. Excellent quality.", "Abdullah M., Madinah"],
      ["Paid with mada in seconds, and Tabby made the Eid shopping easy.", "Sara K., Jeddah"],
      ["The bisht for my wedding was exactly as shown. The gold trim is beautiful.", "Faisal O., Dammam"],
      ["Fast customer care on WhatsApp and easy exchanges.", "Reem H., Khobar"],
    ],
    stats: [[85, "k+", "Happy customers"], [40, "+", "Cities delivered"]],
  },
  footer: {
    blurb: "Modest fashion and traditional wear for men and women, delivered across Saudi Arabia.",
    hours: "Sat–Thu, 10am – 10pm KSA",
    company: "LIBAAS Trading Est.",
    badges: ["mada", "Apple Pay", "Visa", "Mastercard", "STC Pay", "Tabby", "Tamara", "COD"],
    perks: [["Fast delivery", "Free over {free}"], ["Cash on Delivery", "Pay when it arrives"], ["Easy exchanges", "Within 7 days"], ["Secure payments", "mada, Apple Pay, STC Pay"]],
  },
  shippingNote: "Free delivery on orders over SAR 299. Delivery in 1–2 days to major cities and 2–4 days elsewhere via Aramex, SMSA and SPL. Exchanges within 7 days for unworn items with tags. Prices include 15% VAT.",
  bankDetails: "LIBAAS Trading Est., Al Rajhi Bank, IBAN SA00 8000 0000 0000 0000 0000",
};

export const MARKETS: Record<Market, MarketConfig> = { pk: PK, sa: SA };

// ---- current preferences (module state, set once on the client before the store hydrates)
const PREFS_KEY = "libaas-prefs";
let current: Prefs = { market: "pk", lang: "en" };

export const getPrefs = () => current;
export const getMarket = () => current.market;
export const getLang = () => current.lang;
export const market = () => MARKETS[current.market];

function valid(p: Partial<Prefs>): Prefs {
  const m: Market = p.market === "sa" ? "sa" : "pk";
  const langs = MARKETS[m].langs;
  const l: Lang = p.lang && langs.includes(p.lang) ? p.lang : langs[0];
  return { market: m, lang: l };
}

/** Client only: read prefs from the URL (?market=&lang=) or localStorage, falling back to the deployment default. */
export function loadPrefs(): Prefs {
  let p: Partial<Prefs> = {};
  try {
    p = JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}");
  } catch {}
  const q = new URLSearchParams(location.search);
  const qm = q.get("market"), ql = q.get("lang");
  if (qm) p = { market: qm as Market, lang: (ql as Lang) ?? undefined };
  else if (ql) p = { ...p, lang: ql as Lang };
  if (!p.market && process.env.NEXT_PUBLIC_DEFAULT_MARKET) p.market = process.env.NEXT_PUBLIC_DEFAULT_MARKET as Market;
  current = valid(p);
  // the embeddable widget runs on other brands' sites: don't change this visitor's LIBAAS prefs
  if (!location.pathname.startsWith("/embed")) localStorage.setItem(PREFS_KEY, JSON.stringify(current));
  return current;
}

/** Switch market/language and reload into it. */
export function switchPrefs(p: Partial<Prefs>) {
  const next = valid({ ...current, ...p, ...(p.market && p.market !== current.market && !p.lang ? { lang: undefined } : {}) });
  localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  const url = new URL(location.href);
  url.searchParams.delete("market");
  url.searchParams.delete("lang");
  // product pages are market specific; land on the home page when the market changes
  if (next.market !== current.market && /^\/(product|order)\//.test(url.pathname)) url.pathname = "/";
  location.href = url.toString();
}

/**
 * Inline <head> script: applies lang/dir before first paint and hides the page until the
 * chosen market's data and translations are in place (avoids a flash of the default store).
 */
export const PREFS_BOOT_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem("${PREFS_KEY}")||"{}");var q=new URLSearchParams(location.search);if(q.get("market")){p={market:q.get("market"),lang:q.get("lang")}}else if(q.get("lang")){p.lang=q.get("lang")}var m=(p.market||"${process.env.NEXT_PUBLIC_DEFAULT_MARKET ?? "pk"}")==="sa"?"sa":"pk";var l=m==="sa"?(p.lang==="en"?"en":"ar"):"en";var d=document.documentElement;d.lang=l;d.dir=l==="ar"&&!location.pathname.startsWith("/admin")?"rtl":"ltr";if(m!=="pk"||l!=="en")d.classList.add("prefs-pending")}catch(e){}})();`;
