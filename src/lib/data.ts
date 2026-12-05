import { SEED_PHOTOS } from "./photos";
import type { Category, ColorOption, Coupon, Customer, Gender, Order, OrderStatus, Pattern, PaymentMethod, Product, Review, Silhouette, StoreSettings } from "./types";

import type { Market } from "./market";
import { getMarket } from "./market";

export const CATEGORY_META: Record<Category, { label: string; silhouette: Silhouette; genders: Gender[]; blurb: string; markets?: Market[] }> = {
  "shalwar-kameez": { label: "Shalwar Kameez", silhouette: "kameez", genders: ["men", "women"], blurb: "Timeless two-piece classics, tailored for every occasion." },
  kurta: { label: "Kurtas", silhouette: "kurta", genders: ["men", "women"], blurb: "Easy kurtas for Jummah, office and evenings out." },
  "t-shirts": { label: "T-Shirts", silhouette: "tee", genders: ["men", "women"], blurb: "Supima and pima cotton essentials." },
  shirts: { label: "Shirts", silhouette: "shirt", genders: ["men"], blurb: "Crisp formal and casual shirts." },
  suits: { label: "Suits & Blazers", silhouette: "blazer", genders: ["men"], blurb: "Sharp two-piece and three-piece suiting." },
  jeans: { label: "Jeans", silhouette: "jeans", genders: ["men", "women"], blurb: "Slim, straight and wide-leg denim." },
  unstitched: { label: "Unstitched", silhouette: "unstitched", genders: ["women", "men"], blurb: "Lawn, khaddar and chiffon fabric sets, 2 and 3 piece." },
  dresses: { label: "Dresses & Frocks", silhouette: "dress", genders: ["women"], blurb: "Maxis, frocks and festive gowns." },
  "co-ords": { label: "Co-ord Sets", silhouette: "coord", genders: ["women"], blurb: "Matching sets with modern cuts." },
  // Saudi Arabia
  thobes: { label: "Thobes", silhouette: "thobe", genders: ["men"], blurb: "Crisp everyday and occasion thobes, Saudi collar and cuffs.", markets: ["sa"] },
  bisht: { label: "Bisht", silhouette: "bisht", genders: ["men"], blurb: "Ceremonial cloaks with hand-finished gold trim.", markets: ["sa"] },
  shemagh: { label: "Shemagh & Ghutra", silhouette: "headwear", genders: ["men"], blurb: "Classic red shemagh and white ghutra.", markets: ["sa"] },
  abayas: { label: "Abayas", silhouette: "abaya", genders: ["women"], blurb: "Open, closed and embroidered abayas for every day and every occasion.", markets: ["sa"] },
  kaftans: { label: "Kaftans & Jalabiyas", silhouette: "dress", genders: ["women", "men"], blurb: "Flowing kaftans and jalabiyas for home, Ramadan and Eid.", markets: ["sa"] },
};

/** Categories sold in the current market (optionally for one gender). */
export function marketCategories(gender?: Gender, m: Market = getMarket()): Category[] {
  return (Object.keys(CATEGORY_META) as Category[]).filter((c) => (CATEGORY_META[c].markets ?? ["pk"]).includes(m) && (!gender || CATEGORY_META[c].genders.includes(gender)));
}

export const C = (name: string, hex: string, accent?: string): ColorOption => ({ name, hex, accent });
export const PAL = {
  white: C("Ivory", "#f4f1ea", "#c9b37e"),
  black: C("Jet Black", "#1d1d1f", "#b8975a"),
  navy: C("Navy", "#1f2a44", "#c8a96a"),
  sky: C("Sky Blue", "#a8c5e2", "#ffffff"),
  olive: C("Olive", "#6b6f3a", "#e7d9a8"),
  maroon: C("Maroon", "#6d1a2a", "#e3c27a"),
  beige: C("Sand Beige", "#d8c3a5", "#7a5c3e"),
  grey: C("Ash Grey", "#8e9196", "#f0f0f0"),
  teal: C("Teal", "#1f6f6b", "#f2d58a"),
  mint: C("Mint", "#bfe3d0", "#2f6b56"),
  blush: C("Blush Pink", "#f2c4c4", "#9b3b4c"),
  mustard: C("Mustard", "#d4a93a", "#6d1a2a"),
  lilac: C("Lilac", "#c7b6e0", "#4b3a6b"),
  emerald: C("Emerald", "#1e6b4f", "#e8c66a"),
  rust: C("Rust", "#b2532b", "#f6e1c3"),
  denim: C("Indigo Denim", "#2e4a7a", "#c9a46a"),
  lightDenim: C("Light Wash", "#7c9cc4", "#d9b57a"),
  charcoal: C("Charcoal", "#3a3d42", "#c0c0c0"),
  coral: C("Coral", "#f08a6c", "#ffffff"),
  peach: C("Peach", "#f6c7a5", "#a2513a"),
};

const MEN_SIZES = ["S", "M", "L", "XL", "XXL"];
const WOMEN_SIZES = ["XS", "S", "M", "L", "XL"];
const JEANS_SIZES = ["28", "30", "32", "34", "36"];
const UNSTITCHED = ["2 Piece", "3 Piece"];

export type Seed = [name: string, gender: Gender, category: Category, pattern: Pattern, fabric: string, price: number, colors: ColorOption[], extra?: Partial<Product>];

const seeds: Seed[] = [
  // Men — shalwar kameez
  ["Classic Wash & Wear Shalwar Kameez", "men", "shalwar-kameez", "solid", "Wash & Wear", 5490, [PAL.white, PAL.charcoal, PAL.navy, PAL.beige], { bestseller: true }],
  ["Premium Egyptian Cotton Suit", "men", "shalwar-kameez", "solid", "Egyptian Cotton", 7990, [PAL.sky, PAL.white, PAL.grey], { isNew: true }],
  ["Embroidered Placket Kameez Shalwar", "men", "shalwar-kameez", "embroidered", "Cotton Silk", 9490, [PAL.black, PAL.maroon, PAL.white], { bestseller: true }],
  ["Boski Festive Shalwar Kameez", "men", "shalwar-kameez", "solid", "Boski", 11990, [PAL.beige, PAL.mustard], { compareAt: 14990 }],
  ["Winter Khaddar Shalwar Kameez", "men", "shalwar-kameez", "solid", "Khaddar", 6290, [PAL.olive, PAL.charcoal, PAL.rust], { isNew: true }],
  // Men — kurta
  ["Textured Cotton Kurta", "men", "kurta", "stripes", "Textured Cotton", 3990, [PAL.white, PAL.sky, PAL.black]],
  ["Jummah Collection Kurta", "men", "kurta", "embroidered", "Cambric", 4790, [PAL.white, PAL.mint, PAL.navy], { bestseller: true }],
  // Men — tees
  ["Essential Pima Crew Tee", "men", "t-shirts", "solid", "Pima Cotton", 1990, [PAL.white, PAL.black, PAL.navy, PAL.olive, PAL.grey], { bestseller: true }],
  ["Breton Stripe Tee", "men", "t-shirts", "stripes", "Cotton Jersey", 2290, [PAL.navy, PAL.white], { compareAt: 2990 }],
  ["Oversized Heavyweight Tee", "men", "t-shirts", "solid", "Heavy Cotton 240gsm", 2690, [PAL.beige, PAL.black, PAL.rust], { isNew: true }],
  ["Polo Pique Tee", "men", "t-shirts", "solid", "Pique Cotton", 2990, [PAL.teal, PAL.white, PAL.maroon]],
  // Men — shirts
  ["Oxford Button-Down Shirt", "men", "shirts", "solid", "Oxford Cotton", 3990, [PAL.sky, PAL.white, PAL.lilac], { bestseller: true }],
  ["Gingham Check Casual Shirt", "men", "shirts", "check", "Poplin", 3690, [PAL.navy, PAL.maroon, PAL.olive]],
  ["Linen Blend Summer Shirt", "men", "shirts", "solid", "Linen Blend", 4490, [PAL.beige, PAL.white, PAL.mint], { isNew: true }],
  // Men — suits
  ["Tailored Two-Piece Suit", "men", "suits", "solid", "Wool Blend", 24990, [PAL.navy, PAL.charcoal, PAL.black], { bestseller: true }],
  ["Windowpane Check Blazer", "men", "suits", "check", "Tweed", 15990, [PAL.grey, PAL.beige], { compareAt: 19990 }],
  ["Velvet Wedding Prince Coat", "men", "suits", "embroidered", "Velvet", 32990, [PAL.maroon, PAL.emerald, PAL.black], { isNew: true }],
  // Men — jeans
  ["Slim Fit Stretch Jeans", "men", "jeans", "solid", "Stretch Denim", 4990, [PAL.denim, PAL.lightDenim, PAL.black], { bestseller: true }],
  ["Straight Fit Rigid Jeans", "men", "jeans", "solid", "Rigid Denim 13oz", 5490, [PAL.denim, PAL.charcoal]],
  // Men — unstitched
  ["Men's Unstitched Latha Fabric", "men", "unstitched", "solid", "Latha", 3290, [PAL.white, PAL.sky, PAL.grey]],
  // Women — unstitched
  ["Summer Lawn 3-Piece — Gulnar", "women", "unstitched", "floral", "Lawn with Chiffon Dupatta", 6990, [PAL.mint, PAL.blush, PAL.peach], { bestseller: true }],
  ["Digital Printed Lawn 2-Piece", "women", "unstitched", "block", "Lawn", 3990, [PAL.coral, PAL.sky, PAL.mustard], { compareAt: 4990 }],
  ["Embroidered Chiffon 3-Piece — Noor", "women", "unstitched", "embroidered", "Chiffon", 12990, [PAL.lilac, PAL.white, PAL.emerald], { isNew: true }],
  ["Khaddar Winter 3-Piece", "women", "unstitched", "block", "Khaddar with Shawl", 7490, [PAL.rust, PAL.olive, PAL.maroon]],
  ["Jacquard Festive 3-Piece", "women", "unstitched", "embroidered", "Jacquard", 10490, [PAL.mustard, PAL.teal]],
  // Women — shalwar kameez (stitched)
  ["Ready-to-Wear Block Print Suit", "women", "shalwar-kameez", "block", "Cambric", 5990, [PAL.white, PAL.blush, PAL.sky], { bestseller: true }],
  ["Embroidered Lawn Kameez Trouser", "women", "shalwar-kameez", "embroidered", "Lawn", 7490, [PAL.mint, PAL.peach, PAL.lilac], { isNew: true }],
  ["Silk Festive 3-Piece Suit", "women", "shalwar-kameez", "embroidered", "Raw Silk", 15990, [PAL.maroon, PAL.emerald, PAL.mustard], { compareAt: 18990 }],
  // Women — kurta
  ["Straight Cut Printed Kurti", "women", "kurta", "floral", "Lawn", 2990, [PAL.blush, PAL.mint, PAL.white]],
  ["A-Line Embroidered Kurta", "women", "kurta", "embroidered", "Cotton Net", 4490, [PAL.white, PAL.black, PAL.teal], { bestseller: true }],
  // Women — dresses
  ["Tiered Maxi Dress", "women", "dresses", "floral", "Viscose", 6490, [PAL.coral, PAL.lilac, PAL.mint], { isNew: true }],
  ["Angrakha Style Frock", "women", "dresses", "embroidered", "Chiffon", 13990, [PAL.blush, PAL.maroon, PAL.white], { bestseller: true }],
  ["Linen Shirt Dress", "women", "dresses", "solid", "Linen", 5490, [PAL.beige, PAL.olive, PAL.sky]],
  ["Velvet Evening Gown", "women", "dresses", "solid", "Velvet", 18990, [PAL.emerald, PAL.black, PAL.maroon], { compareAt: 22990 }],
  // Women — co-ords
  ["Linen Co-ord Set", "women", "co-ords", "solid", "Linen", 5990, [PAL.peach, PAL.mint, PAL.white], { isNew: true }],
  ["Printed Shirt & Pants Co-ord", "women", "co-ords", "block", "Cotton", 4990, [PAL.sky, PAL.mustard]],
  // Women — tees & jeans
  ["Women's Relaxed Cotton Tee", "women", "t-shirts", "solid", "Organic Cotton", 1790, [PAL.white, PAL.blush, PAL.black, PAL.lilac], { bestseller: true }],
  ["Ribbed Fitted Tee", "women", "t-shirts", "stripes", "Rib Knit", 1990, [PAL.beige, PAL.white, PAL.black]],
  ["High-Rise Wide Leg Jeans", "women", "jeans", "solid", "Denim", 4990, [PAL.lightDenim, PAL.denim], { isNew: true }],
  ["Mom Fit Jeans", "women", "jeans", "solid", "Cotton Denim", 4490, [PAL.denim, PAL.black, PAL.lightDenim], { bestseller: true }],
];

export function slugify(s: string) {
  return s.toLowerCase().replace(/[—–]/g, " ").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

/** Deterministic pseudo-random for stable seed data (SSR == CSR). */
export function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

export interface BuildOpts {
  idPrefix: string;
  skuPrefix: string;
  madeIn: string;
  sizesFor?: (category: Category, gender: Gender) => string[];
  describe?: (name: string, fabric: string, pattern: Pattern, category: Category) => string;
  details?: (fabric: string, category: Category) => string[];
}

export function buildProducts(rows: Seed[], photos: string[][], o: BuildOpts): Product[] {
  return rows.map(([name, gender, category, pattern, fabric, price, colors, extra], i) => {
  const r = rng(i + 7);
  const sizes = o.sizesFor ? o.sizesFor(category, gender) : category === "unstitched" ? UNSTITCHED : category === "jeans" ? JEANS_SIZES : gender === "men" ? MEN_SIZES : WOMEN_SIZES;
  const stock: Record<string, number> = {};
  sizes.forEach((s) => (stock[s] = Math.floor(r() * 25) + (r() > 0.85 ? 0 : 2)));
  const meta = CATEGORY_META[category];
  const g = gender === "men" ? "men's" : "women's";
  const days = Math.floor(r() * 120);
  return {
    id: `${o.idPrefix}${String(i + 1).padStart(3, "0")}`,
    slug: slugify(name),
    name,
    gender,
    category,
    silhouette: meta.silhouette,
    pattern,
    fabric,
    price,
    colors,
    sizes,
    stock,
    description: o.describe
      ? o.describe(name, fabric, pattern, category)
      : category === "unstitched"
        ? `A ${fabric.toLowerCase()} fabric set from our ${g} unstitched range. Get it tailored to your exact measurements, or add our stitching service at checkout. ${meta.blurb}`
        : `Our ${name.toLowerCase()} is cut from ${fabric.toLowerCase()} for all-day comfort, with a refined ${pattern === "solid" ? "clean" : pattern} finish. ${meta.blurb}`,
    details: o.details
      ? o.details(fabric, category)
      : category === "unstitched"
        ? ["Shirt: 3.0 m printed/embroidered front, back and sleeves", "Dupatta: 2.5 m (3-piece only)", "Trouser: 2.5 m dyed fabric", `Fabric: ${fabric}`]
        : [`Fabric: ${fabric}`, `Fit: ${category === "jeans" ? "Slim through hip and thigh" : "Regular fit"}`, "Model is 5'11\" / 180 cm wearing size M", o.madeIn],
    care: ["Hand or machine wash cold", "Do not bleach", "Iron on medium heat", "Dry in shade to protect colour"],
    tags: [pattern, fabric.toLowerCase(), meta.label.toLowerCase()],
    rating: Math.round((3.9 + r() * 1.1) * 10) / 10,
    reviewCount: Math.floor(r() * 220) + 4,
    createdAt: new Date(Date.UTC(2026, 10, 30) - days * 86400000).toISOString(),
    active: true,
    sku: `${o.skuPrefix}-${gender === "men" ? "M" : "W"}-${String(i + 1).padStart(4, "0")}`,
    images: photos[i],
    // demo galleries borrow photos from other products, so only the first one is this exact garment
    tryOnImage: 0,
    ...extra,
  } as Product;
  });
}

export const seedProducts: Product[] = buildProducts(seeds, SEED_PHOTOS, { idPrefix: "p", skuPrefix: "LB", madeIn: "Made in Pakistan" });


const CITIES = ["Karachi", "Lahore", "Islamabad", "Rawalpindi", "Faisalabad", "Multan", "Peshawar", "Quetta", "Sialkot", "Hyderabad"];
export const PK_CITIES = [...CITIES, "Gujranwala", "Bahawalpur", "Sargodha", "Abbottabad", "Sukkur", "Mardan", "Other"];
export const PROVINCES = ["Punjab", "Sindh", "Khyber Pakhtunkhwa", "Balochistan", "Islamabad Capital Territory", "Gilgit-Baltistan", "Azad Kashmir"];

const NAMES = ["Ayesha Khan", "Bilal Ahmed", "Fatima Malik", "Hamza Raza", "Zainab Hussain", "Usman Tariq", "Mahnoor Shah", "Ali Haider", "Sana Javed", "Omar Farooq", "Hira Siddiqui", "Saad Qureshi", "Amna Iqbal", "Danish Mirza", "Iqra Butt", "Faisal Chaudhry"];

export const seedCustomers: Customer[] = NAMES.map((name, i) => ({
  id: `c${i + 1}`,
  name,
  email: `${name.split(" ")[0].toLowerCase()}.${name.split(" ")[1].toLowerCase()}@example.com`,
  phone: `03${String(10 + (i % 40)).padStart(2, "0")}${String(1234567 + i * 7331).slice(0, 7)}`,
  city: CITIES[i % CITIES.length],
  password: "demo",
  createdAt: new Date(Date.UTC(2026, 5, 1) + i * 9 * 86400000).toISOString(),
  addresses: [],
}));

const STATUS_FLOW: OrderStatus[] = ["pending", "confirmed", "packed", "shipped", "out-for-delivery", "delivered"];
const PAYS: PaymentMethod[] = ["cod", "cod", "card", "jazzcash", "easypaisa", "cod", "bank"];

export interface OrderOpts {
  prefix: string;
  pays: PaymentMethod[];
  couriers: string[];
  freeOver: number;
  shipping: number;
  region: (city: string) => string;
  street: (i: number) => string;
  tracking: (i: number) => string;
}

export function buildOrders(products: Product[], customers: Customer[], o: OrderOpts): Order[] {
  return Array.from({ length: 64 }, (_, i) => {
  const r = rng(i * 13 + 3);
  const cust = customers[Math.floor(r() * customers.length)];
  const n = 1 + Math.floor(r() * 3);
  const lines = Array.from({ length: n }, () => {
    const p = products[Math.floor(r() * products.length)];
    return { productId: p.id, name: p.name, size: p.sizes[Math.floor(r() * p.sizes.length)], color: p.colors[0].name, qty: 1 + (r() > 0.8 ? 1 : 0), price: p.price };
  });
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const shipping = subtotal >= o.freeOver ? 0 : o.shipping;
  const daysAgo = Math.floor(Math.pow(r(), 1.6) * 60);
  const created = new Date(Date.UTC(2026, 11, 4) - daysAgo * 86400000 - Math.floor(r() * 86400000));
  let stage = daysAgo > 7 ? 5 : Math.min(5, Math.floor(daysAgo / 1.4));
  const cancelled = r() > 0.94;
  if (i < 3) stage = 0;
  const history = STATUS_FLOW.slice(0, stage + 1).map((s, k) => ({ status: s, at: new Date(created.getTime() + k * 20 * 3600000).toISOString() }));
  if (cancelled) history.push({ status: "cancelled", at: new Date(created.getTime() + 5 * 3600000).toISOString() });
  const payment = o.pays[Math.floor(r() * o.pays.length)];
  const status = cancelled ? "cancelled" : STATUS_FLOW[stage];
  return {
    id: `${o.prefix}${String(10240 + i)}`,
    createdAt: created.toISOString(),
    customerEmail: cust.email,
    address: { fullName: cust.name, phone: cust.phone, email: cust.email, city: cust.city, province: o.region(cust.city), address: o.street(i) },
    lines,
    subtotal,
    discount: 0,
    shipping,
    total: subtotal + shipping,
    payment,
    paymentStatus: payment === "cod" ? (status === "delivered" ? "paid" : "unpaid") : "paid",
    shippingMethod: r() > 0.8 ? "express" : "standard",
    status,
    courier: stage >= 3 ? o.couriers[i % o.couriers.length] : undefined,
    trackingNo: stage >= 3 ? o.tracking(i) : undefined,
    history,
  } as Order;
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const seedOrders: Order[] = buildOrders(seedProducts, seedCustomers, {
  prefix: "LB",
  pays: PAYS,
  couriers: ["TCS", "Leopards", "M&P", "PostEx"],
  freeOver: 5000,
  shipping: 250,
  region: () => "Punjab",
  street: (i) => `House ${10 + i}, Street ${1 + (i % 9)}, Block ${"ABCDEF"[i % 6]}`,
  tracking: (i) => `TRK${(88123400 + i * 37).toString()}`,
});


const REVIEW_TEXT: [string, string, Review["fit"]][] = [
  ["Exactly like the pictures", "The fabric quality is excellent and the colour is true to the photos. Stitching is neat.", "true"],
  ["Great fit", "Ordered my usual size and it fits perfectly. Delivery to my city took 3 days.", "true"],
  ["Runs a little small", "Lovely design but I'd size up. Exchange was easy though.", "small"],
  ["Premium feel", "Feels much more expensive than the price. Will order again for Eid.", "true"],
  ["Slightly loose", "Comfortable but a bit roomy on the shoulders.", "large"],
  ["Try-on helped a lot", "The virtual try-on gave me a good idea of the colour on me before buying.", "true"],
];
export const buildReviews = (products: Product[], names: string[], texts: [string, string, Review["fit"]][]): Review[] =>
  products.flatMap((p, i) =>
  Array.from({ length: 2 + (i % 3) }, (_, k) => {
    const t = texts[(i + k) % texts.length];
    return {
      id: `r${i}-${k}`,
      productId: p.id,
      name: names[(i * 3 + k) % names.length],
      rating: k === 2 ? 4 : 5 - ((i + k) % 2),
      title: t[0],
      body: t[1],
      fit: t[2],
      createdAt: new Date(Date.UTC(2026, 10, 1) + (i * 2 + k) * 86400000).toISOString(),
      approved: !(i % 11 === 0 && k === 1),
      verified: k !== 1,
    };
  }),
);
export const seedReviews: Review[] = buildReviews(seedProducts, NAMES, REVIEW_TEXT);

export const seedCoupons: Coupon[] = [
  { code: "WELCOME10", type: "percent", value: 10, minOrder: 0, active: true, used: 132 },
  { code: "EID2026", type: "percent", value: 20, minOrder: 8000, active: true, used: 58, expiresAt: "2027-04-01T00:00:00.000Z" },
  { code: "FLAT1000", type: "fixed", value: 1000, minOrder: 7000, active: true, used: 21, usageLimit: 500 },
  { code: "FREESHIP", type: "shipping", value: 0, minOrder: 0, active: true, used: 300 },
  { code: "SUMMER15", type: "percent", value: 15, minOrder: 3000, active: false, used: 410 },
];

export const seedSettings: StoreSettings = {
  storeName: "LIBAAS",
  supportPhone: "+92 300 0000000",
  supportEmail: "care@libaas.pk",
  whatsapp: "923000000000",
  freeShippingThreshold: 5000,
  standardShipping: 250,
  expressShipping: 450,
  codFee: 0,
  payments: { cod: true, card: true, jazzcash: true, easypaisa: true, bank: true },
  announcement: "Free delivery across Pakistan on orders over Rs 5,000 · Cash on Delivery available",
};

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cod: "Cash on Delivery",
  card: "Credit / Debit Card",
  jazzcash: "JazzCash",
  easypaisa: "Easypaisa",
  bank: "Bank Transfer",
  mada: "mada",
  applepay: "Apple Pay",
  stcpay: "STC Pay",
  tabby: "Tabby: split in 4, no interest",
  tamara: "Tamara: pay later",
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Order placed",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "Shipped",
  "out-for-delivery": "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};
export { STATUS_FLOW };
