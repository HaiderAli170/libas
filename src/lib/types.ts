export type Gender = "men" | "women";
export type Category =
  | "shalwar-kameez"
  | "kurta"
  | "t-shirts"
  | "shirts"
  | "suits"
  | "jeans"
  | "unstitched"
  | "dresses"
  | "co-ords"
  // Saudi Arabia
  | "thobes"
  | "bisht"
  | "shemagh"
  | "abayas"
  | "kaftans";

export type Pattern = "solid" | "stripes" | "block" | "check" | "embroidered" | "floral";

/** How the garment is drawn and how the try-on overlay is anchored to the body. */
export type Silhouette =
  | "kameez" // long tunic + shalwar
  | "kurta"
  | "tee"
  | "shirt"
  | "blazer"
  | "jeans"
  | "dress"
  | "unstitched"
  | "coord"
  | "thobe" // ankle-length men's robe
  | "abaya" // long open/closed over-garment
  | "bisht" // ceremonial cloak with gold trim
  | "headwear"; // shemagh / ghutra (no body try-on)

export interface ColorOption {
  name: string;
  hex: string;
  accent?: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  gender: Gender;
  category: Category;
  silhouette: Silhouette;
  pattern: Pattern;
  fabric: string;
  price: number; // PKR
  compareAt?: number; // original price when on sale
  colors: ColorOption[];
  sizes: string[];
  /** stock per size */
  stock: Record<string, number>;
  description: string;
  details: string[];
  care: string[];
  tags: string[];
  rating: number;
  reviewCount: number;
  isNew?: boolean;
  bestseller?: boolean;
  /** Arabic name & description (KSA market) */
  nameAr?: string;
  descriptionAr?: string;
  /** optional photo URLs (admin can add). Falls back to generated garment art. */
  images?: string[];
  /** Which of `images` the virtual try-on cuts the garment from (default: the best-scoring one; null: use the drawn garment). */
  tryOnImage?: number | null;
  createdAt: string;
  active: boolean;
  sku: string;
}

export interface CartItem {
  key: string; // productId|size|color
  productId: string;
  size: string;
  color: string;
  qty: number;
}

export interface Address {
  fullName: string;
  phone: string;
  email: string;
  city: string;
  province: string;
  address: string;
  postalCode?: string;
}

export type PaymentMethod =
  | "cod"
  | "card"
  | "bank"
  // Pakistan
  | "jazzcash"
  | "easypaisa"
  // Saudi Arabia
  | "mada"
  | "applepay"
  | "stcpay"
  | "tabby"
  | "tamara";
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "packed"
  | "shipped"
  | "out-for-delivery"
  | "delivered"
  | "cancelled"
  | "returned";

export interface OrderLine {
  productId: string;
  name: string;
  size: string;
  color: string;
  qty: number;
  price: number;
}

export interface Order {
  id: string;
  createdAt: string;
  customerEmail: string;
  address: Address;
  lines: OrderLine[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  coupon?: string;
  payment: PaymentMethod;
  paymentStatus: "unpaid" | "paid" | "refunded";
  shippingMethod: "standard" | "express";
  status: OrderStatus;
  courier?: string;
  trackingNo?: string;
  history: { status: OrderStatus; at: string; note?: string }[];
  notes?: string;
}

export interface Review {
  id: string;
  productId: string;
  name: string;
  rating: number;
  title: string;
  body: string;
  fit: "small" | "true" | "large";
  createdAt: string;
  approved: boolean;
  verified: boolean;
}

export interface Coupon {
  code: string;
  type: "percent" | "fixed" | "shipping";
  value: number;
  minOrder: number;
  active: boolean;
  usageLimit?: number;
  used: number;
  expiresAt?: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  password: string; // demo only: stored hashed-ish
  createdAt: string;
  addresses: Address[];
  blocked?: boolean;
}

export interface StoreSettings {
  storeName: string;
  supportPhone: string;
  supportEmail: string;
  whatsapp: string;
  freeShippingThreshold: number;
  standardShipping: number;
  expressShipping: number;
  codFee: number;
  payments: Partial<Record<PaymentMethod, boolean>>;
  announcement: string;
}
