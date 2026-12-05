/**
 * Saudi Arabia catalogue and demo data (SAR, VAT-inclusive prices).
 * Photos are free-to-use Unsplash images (Unsplash License).
 */
import { buildOrders, buildProducts, buildReviews, C, type Seed } from "./data";
import type { Category, ColorOption, Coupon, Customer, Gender, Pattern, PaymentMethod, Product, Review, StoreSettings } from "./types";

const U = (id: string, w = 900) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;
const PH = {
  abayaStairs: "1728487235101-664d87965931",
  abayaFloralCuff: "1772474500365-c2c520545f44",
  satinGroup: "1736342182213-6c037467cb38",
  abayaPearl: "1772474578035-bebcd90b355d",
  abayaGold: "1724412665971-114bd351a42d",
  satinSeated: "1736342182642-e2042084f47c",
  abayaStone: "1752794673269-dc356838c5fd",
  abayaSilver: "1772474521525-c022114367ce",
  abayaBeigeEmb: "1760083545495-b297b1690672",
  abayaBeigeBelt: "1762605135012-56a59a059e60",
  abayaNavy: "1762605135326-5c4bcc5ef006",
  thobeShemagh: "1616147147027-60d49d3582c4",
  thobeGreen: "1781106300863-9d309ef97d17",
  thobeMadinah: "1789013761583-11f9c41bb6a1",
  bishtBrown: "1756412066323-a336d2becc10",
  bishtA: "1756412066334-faa0ba38261f",
  bishtB: "1756412066366-b46dafaca253",
  bishtC: "1756412066387-2b518da6a7d6",
  shemaghPortrait: "1624411024074-18a756682b50",
  thobeGrass: "1625236466493-72842ceec47b",
  shemaghBack: "1747178352304-9a11a5ce076b",
  kaftanFloral: "1629200468267-b926a7675ce2",
  kaftanWhite: "1629200468327-78bdb7e47c85",
  kaftanLace: "1629200468328-87bf3adfb78b",
  jalabiyaStriped: "1762782777495-9d297f3d9d3d",
  jalabiyaWhite: "1780601247035-e34a7b06d35b",
  kaftanPrint: "1753192108606-b4a2bc9e5661",
  thobeSky: "1785613590313-e709c8812c3a",
  thobeGrey: "1785613590284-85793d25e0b9",
  thobeWhiteRoad: "1785612515281-078771bccd37",
  thobeGreen2: "1781106300735-642140b52890",
  kaftanPool: "1753192104240-209f3fb568ef",
} as const;
type K = keyof typeof PH;
const ph = (a: K, b: K, c: K) => [U(PH[a]), U(PH[b]), U(PH[c], 1400)];

const SA_PAL = {
  white: C("Pure White", "#f7f7f4", "#d8d2c4"),
  offwhite: C("Off White", "#ece6da", "#bfae8a"),
  sky: C("Sky Blue", "#a9c6df", "#ffffff"),
  grey: C("Light Grey", "#c9cbcd", "#8a8d90"),
  olive: C("Olive", "#5f6b3c", "#e3d6a2"),
  charcoal: C("Charcoal", "#36383c", "#b9b0a0"),
  brown: C("Camel Brown", "#6b4a2f", "#d8b46a"),
  black: C("Black", "#141414", "#c9a24a"),
  blackSilver: C("Black & Silver", "#151517", "#c8ccd2"),
  beige: C("Beige", "#d6c3a3", "#8a6a43"),
  stone: C("Stone", "#cfc6b8", "#7c7266"),
  navy: C("Navy", "#1d2742", "#c9a96a"),
  red: C("Red & White", "#b3202a", "#ffffff"),
  champagne: C("Champagne", "#e6d3b0", "#b48a4a"),
  rose: C("Dusty Rose", "#d9a6a1", "#ffffff"),
  blueWhite: C("Blue & White", "#3f5f9e", "#ffffff"),
};
const P = SA_PAL;

type SaSeed = [name: string, gender: Gender, category: Category, pattern: Pattern, fabric: string, price: number, colors: ColorOption[], extra: Partial<Product>, nameAr: string, photos: string[]];
const rows: SaSeed[] = [
  // Men: thobes
  ["Classic White Saudi Thobe", "men", "thobes", "solid", "Japanese Cotton Blend", 189, [P.white, P.offwhite], { bestseller: true }, "ثوب سعودي أبيض كلاسيكي", ph("thobeShemagh", "thobeGrass", "thobeWhiteRoad")],
  ["Daily Cotton Thobe", "men", "thobes", "solid", "Cotton", 149, [P.white, P.offwhite, P.grey], {}, "ثوب قطني يومي", ph("thobeWhiteRoad", "thobeMadinah", "thobeGrass")],
  ["Sky Blue Summer Thobe", "men", "thobes", "solid", "Linen Blend", 169, [P.sky, P.grey, P.white], { isNew: true }, "ثوب صيفي أزرق سماوي", ph("thobeSky", "thobeGrey", "thobeWhiteRoad")],
  ["Winter Wool Thobe", "men", "thobes", "solid", "Wool Blend", 259, [P.olive, P.charcoal, P.brown], { isNew: true, bestseller: true }, "ثوب شتوي صوف", ph("thobeGreen", "thobeGreen2", "thobeGreen")],
  ["Premium Occasion Thobe", "men", "thobes", "solid", "Swiss Voile", 299, [P.offwhite, P.white], { compareAt: 349 }, "ثوب فاخر للمناسبات", ph("thobeGrass", "thobeShemagh", "thobeMadinah")],
  // Men: jalabiya
  ["Moroccan Striped Jalabiya", "men", "kaftans", "stripes", "Cotton", 229, [P.brown, P.charcoal], { isNew: true }, "جلابية مغربية مقلمة", ph("jalabiyaStriped", "jalabiyaWhite", "jalabiyaStriped")],
  ["Embroidered White Jalabiya", "men", "kaftans", "embroidered", "Cotton Voile", 199, [P.white, P.offwhite], {}, "جلابية بيضاء مطرزة", ph("jalabiyaWhite", "jalabiyaStriped", "thobeMadinah")],
  // Men: bisht
  ["Royal Bisht with Gold Zari", "men", "bisht", "embroidered", "Fine Wool with Zari", 1290, [P.brown, P.black, P.beige], { bestseller: true, compareAt: 1490 }, "بشت ملكي بزري ذهبي", ph("bishtBrown", "bishtA", "bishtC")],
  ["Black Ceremonial Bisht", "men", "bisht", "embroidered", "Wool Blend", 990, [P.black, P.brown], { isNew: true }, "بشت أسود للمناسبات", ph("bishtB", "bishtC", "bishtA")],
  // Men: shemagh & ghutra
  ["Classic Red Shemagh", "men", "shemagh", "check", "Cotton", 129, [P.red], { bestseller: true }, "شماغ أحمر كلاسيكي", ph("shemaghPortrait", "shemaghBack", "thobeShemagh")],
  ["White Ghutra", "men", "shemagh", "solid", "Cotton Voile", 89, [P.white], {}, "غترة بيضاء", ph("shemaghBack", "shemaghPortrait", "thobeShemagh")],
  ["Winter Shemagh with Agal", "men", "shemagh", "check", "Cotton Wool", 169, [P.red], { compareAt: 199 }, "شماغ شتوي مع عقال", ph("shemaghPortrait", "thobeShemagh", "shemaghBack")],
  // Women: abayas
  ["Classic Open Black Abaya", "women", "abayas", "solid", "Crepe", 249, [P.black], { bestseller: true, tryOnImage: null }, "عباية سوداء مفتوحة كلاسيكية", ph("abayaStairs", "abayaFloralCuff", "abayaPearl")],
  ["Silver Embroidered Abaya", "women", "abayas", "embroidered", "Nida", 459, [P.blackSilver, P.black], { isNew: true }, "عباية مطرزة بالفضي", ph("abayaSilver", "abayaFloralCuff", "abayaPearl")],
  ["Gold Trim Evening Abaya", "women", "abayas", "embroidered", "Premium Crepe", 529, [P.black, P.navy], { compareAt: 649 }, "عباية سهرة بحواف ذهبية", ph("abayaGold", "abayaPearl", "abayaFloralCuff")],
  ["Beige Belted Abaya", "women", "abayas", "solid", "Linen Crepe", 329, [P.beige, P.stone, P.black], { isNew: true }, "عباية بيج بحزام", ph("abayaBeigeBelt", "abayaBeigeEmb", "abayaStone")],
  ["Embroidered Beige Abaya", "women", "abayas", "embroidered", "Nida", 399, [P.beige, P.champagne], { bestseller: true }, "عباية بيج مطرزة", ph("abayaBeigeEmb", "abayaStone", "abayaBeigeBelt")],
  ["Stone Everyday Abaya", "women", "abayas", "solid", "Nida", 219, [P.stone, P.black, P.navy], {}, "عباية يومية بلون حجري", ph("abayaStone", "abayaBeigeEmb", "abayaBeigeBelt")],
  ["Navy Kimono Abaya", "women", "abayas", "solid", "Crepe", 289, [P.navy, P.black], { isNew: true }, "عباية كيمونو كحلية", ph("abayaNavy", "satinGroup", "satinSeated")],
  ["Pearl Cuff Black Abaya", "women", "abayas", "embroidered", "Premium Nida", 489, [P.black], { bestseller: true }, "عباية سوداء بأكمام لؤلؤية", ph("abayaPearl", "abayaFloralCuff", "abayaStairs")],
  // Women: kaftans & jalabiyas
  ["Lace Kaftan Layali", "women", "kaftans", "embroidered", "Chiffon with Lace", 359, [P.offwhite, P.champagne], { bestseller: true }, "قفطان دانتيل ليالي", ph("kaftanLace", "kaftanFloral", "kaftanWhite")],
  ["Floral Ramadan Jalabiya", "women", "kaftans", "floral", "Viscose", 199, [P.offwhite, P.rose], { isNew: true }, "جلابية رمضان مورّدة", ph("kaftanFloral", "kaftanWhite", "kaftanLace")],
  ["Satin Navy Kaftan", "women", "kaftans", "solid", "Satin", 279, [P.navy, P.black], {}, "قفطان ساتان كحلي", ph("satinGroup", "satinSeated", "abayaNavy")],
  ["Printed Cotton Kaftan", "women", "kaftans", "block", "Cotton", 149, [P.blueWhite, P.offwhite], { compareAt: 189 }, "قفطان قطني مطبوع", ph("kaftanPrint", "kaftanPool", "kaftanFloral")],
];

const THOBE = ["52", "54", "56", "58", "60", "62"];
const ABAYA = ["50", "52", "54", "56", "58", "60"];
const ONE = ["One Size"];
const sizesFor = (c: Category, g: Gender) => (c === "thobes" ? THOBE : c === "abayas" ? ABAYA : c === "shemagh" ? ONE : g === "men" && c === "kaftans" ? ["S", "M", "L", "XL", "XXL"] : ["S", "M", "L", "XL"]);

const AR_BLURB: Partial<Record<Category, string>> = {
  thobes: "ثوب بقصة سعودية أنيقة وياقة وأكمام مرتبة، مريح طوال اليوم.",
  bisht: "بشت فاخر بحواف ذهبية مشغولة يدوياً، مثالي للأعراس والمناسبات.",
  shemagh: "شماغ وغترة بجودة عالية وتطريز متقن للإطلالة السعودية الأصيلة.",
  abayas: "عباية أنيقة بخامة فاخرة وقصة انسيابية تناسب كل يوم وكل مناسبة.",
  kaftans: "قفطان وجلابية بقصة واسعة ومريحة، مثالية للبيت ورمضان والعيد.",
};

const products: Product[] = buildProducts(
  rows.map((r) => r.slice(0, 8) as Seed),
  rows.map((r) => r[9]),
  {
    idPrefix: "s",
    skuPrefix: "LBS",
    madeIn: "Tailored in Saudi Arabia",
    sizesFor,
    describe: (name, fabric, pattern, category) =>
      category === "thobes"
        ? `Our ${name.toLowerCase()} is cut from ${fabric.toLowerCase()} with a classic Saudi collar, concealed placket and buttoned cuffs. Breathable and easy to iron.`
        : category === "abayas"
          ? `A ${pattern === "embroidered" ? "hand-embellished" : "clean, flowing"} abaya in ${fabric.toLowerCase()}. Comes with a matching tarha (shayla). Free hemming to your height.`
          : category === "bisht"
            ? `A ceremonial bisht in ${fabric.toLowerCase()}, finished with hand-sewn gold zari along the neckline and front edges.`
            : category === "shemagh"
              ? `A soft ${fabric.toLowerCase()} ${name.toLowerCase().includes("ghutra") ? "ghutra" : "shemagh"} with a crisp fold and fine finished edges.`
              : `A flowing ${name.toLowerCase()} in ${fabric.toLowerCase()}, made for comfort at home, in Ramadan and at Eid gatherings.`,
    details: (fabric, category) =>
      category === "thobes"
        ? [`Fabric: ${fabric}`, "Collar: Saudi standing collar", "Sizes are thobe lengths (52–62)", "Tailored in Saudi Arabia"]
        : category === "abayas"
          ? [`Fabric: ${fabric}`, "Includes matching tarha", "Sizes are abaya lengths (50–60)", "Free hemming on request"]
          : category === "shemagh"
            ? [`Fabric: ${fabric}`, "Size: 140 × 140 cm", "Tailored in Saudi Arabia"]
            : [`Fabric: ${fabric}`, "Fit: Relaxed", "Tailored in Saudi Arabia"],
  },
).map((p, i) => ({
  ...p,
  nameAr: rows[i][8],
  descriptionAr: AR_BLURB[p.category],
  care: p.category === "bisht" ? ["Dry clean only", "Store on a wide hanger", "Keep away from perfume sprays"] : ["Hand or machine wash cold", "Do not bleach", "Iron on medium heat", "Dry in shade to protect colour"],
}));

const NAMES = ["Noura Al-Qahtani", "Abdullah Al-Harbi", "Sara Al-Ghamdi", "Faisal Al-Otaibi", "Reem Al-Shehri", "Mohammed Al-Zahrani", "Lama Al-Dosari", "Khalid Al-Mutairi", "Hessa Al-Anazi", "Omar Al-Shammari", "Joud Al-Subaie", "Turki Al-Malki", "Amal Al-Juhani", "Saud Al-Rashidi", "Dana Al-Saud", "Yousef Al-Amri"];
const CITY_REGION: Record<string, string> = { Riyadh: "Riyadh", Jeddah: "Makkah", Makkah: "Makkah", Madinah: "Madinah", Dammam: "Eastern Province", Khobar: "Eastern Province", Taif: "Makkah", Abha: "Asir", Tabuk: "Tabuk", Buraydah: "Qassim" };
const CITIES = Object.keys(CITY_REGION);

/** Arabic spellings of the sample names, used by the Arabic storefront. */
export const NAMES_AR: Record<string, string> = Object.fromEntries(NAMES.map((n, i) => [n, ["نورة القحطاني", "عبدالله الحربي", "سارة الغامدي", "فيصل العتيبي", "ريم الشهري", "محمد الزهراني", "لمى الدوسري", "خالد المطيري", "حصة العنزي", "عمر الشمري", "جود السبيعي", "تركي المالكي", "أمل الجهني", "سعود الرشيدي", "دانة السعود", "يوسف العمري"][i]]));

const customers: Customer[] = NAMES.map((name, i) => {
  const [first, ...rest] = name.split(" ");
  return {
    id: `c${i + 1}`,
    name,
    email: `${first.toLowerCase()}.${rest.join("").replace(/[^A-Za-z]/g, "").toLowerCase()}@example.com`,
    phone: `05${String(10000000 + ((i * 7331 * 13) % 89999999)).slice(0, 8)}`,
    city: CITIES[i % CITIES.length],
    password: "demo",
    createdAt: new Date(Date.UTC(2026, 5, 1) + i * 9 * 86400000).toISOString(),
    addresses: [],
  };
});

const DISTRICTS = ["Al Olaya", "Al Malqa", "Al Rawdah", "Al Aziziyah", "Quba", "Al Shati", "Al Hamra", "Al Nakheel", "Al Safa"];
const orders = buildOrders(products, customers, {
  prefix: "LS",
  pays: ["mada", "mada", "applepay", "cod", "stcpay", "tabby", "card", "tamara"] as PaymentMethod[],
  couriers: ["Aramex", "SMSA", "SPL", "J&T Express"],
  freeOver: 299,
  shipping: 25,
  region: (c) => CITY_REGION[c] ?? "Riyadh",
  street: (i) => `Building ${1200 + i * 7}, ${DISTRICTS[i % DISTRICTS.length]} District`,
  tracking: (i) => `AWB${(54098100 + i * 41).toString()}`,
});

const REVIEWS: [string, string, Review["fit"]][] = [
  ["Exactly like the pictures", "Excellent fabric and the colour matches the photos. Very neat finishing.", "true"],
  ["Perfect length", "Ordered my usual size and the length is perfect. Delivered in two days.", "true"],
  ["Size up", "Beautiful design but slightly narrow, I would take one size up.", "small"],
  ["Premium quality", "Feels much more expensive than the price. Will order again for Eid.", "true"],
  ["A bit roomy", "Comfortable but a little wide on the shoulders.", "large"],
  ["Try-on helped a lot", "The virtual try-on showed me how the colour looks on me before buying.", "true"],
];
const reviews = buildReviews(products, NAMES, REVIEWS);

const coupons: Coupon[] = [
  { code: "WELCOME10", type: "percent", value: 10, minOrder: 0, active: true, used: 96 },
  { code: "EID20", type: "percent", value: 20, minOrder: 400, active: true, used: 41, expiresAt: "2027-04-15T00:00:00.000Z" },
  { code: "FLAT50", type: "fixed", value: 50, minOrder: 300, active: true, used: 18, usageLimit: 500 },
  { code: "FREESHIP", type: "shipping", value: 0, minOrder: 0, active: true, used: 210 },
];

const settings: StoreSettings = {
  storeName: "LIBAAS",
  supportPhone: "+966 55 000 0000",
  supportEmail: "care@libaas.sa",
  whatsapp: "966550000000",
  freeShippingThreshold: 299,
  standardShipping: 25,
  expressShipping: 45,
  codFee: 15,
  payments: { mada: true, applepay: true, card: true, stcpay: true, tabby: true, tamara: true, cod: true, bank: true },
  announcement: "Free delivery across the Kingdom on orders over SAR 299 · Cash on Delivery available",
};

export const SA_SEED = { products, customers, orders, reviews, coupons, settings };
