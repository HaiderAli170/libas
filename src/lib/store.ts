"use client";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { seedCoupons, seedCustomers, seedOrders, seedProducts, seedReviews, seedSettings } from "./data";
import { SA_SEED } from "./data-sa";
import { MARKETS, type Market } from "./market";
import type { Address, CartItem, Coupon, Customer, Order, OrderStatus, PaymentMethod, Product, Review, StoreSettings } from "./types";

interface Session { email: string; name: string }

interface State {
  products: Product[];
  orders: Order[];
  customers: Customer[];
  reviews: Review[];
  coupons: Coupon[];
  settings: StoreSettings;
  cart: CartItem[];
  wishlist: string[];
  recent: string[];
  coupon?: string;
  user?: Session;
  admin?: { email: string };
  hydrated: boolean;

  addToCart: (productId: string, size: string, color: string, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  removeFromCart: (key: string) => void;
  toggleWishlist: (id: string) => void;
  viewed: (id: string) => void;
  applyCoupon: (code: string, subtotal: number) => { ok: boolean; message: string };
  removeCoupon: () => void;
  placeOrder: (o: { address: Address; payment: PaymentMethod; shippingMethod: "standard" | "express"; notes?: string; paid?: boolean }) => Order;
  register: (c: { name: string; email: string; phone: string; password: string }) => { ok: boolean; message: string };
  login: (email: string, password: string) => { ok: boolean; message: string };
  logout: () => void;
  saveAddress: (a: Address) => void;
  addReview: (r: Omit<Review, "id" | "createdAt" | "approved" | "verified">) => void;
  cancelOrder: (id: string) => void;

  adminLogin: (email: string, password: string) => boolean;
  adminLogout: () => void;
  upsertProduct: (p: Product) => void;
  deleteProduct: (id: string) => void;
  setStock: (id: string, size: string, qty: number) => void;
  setOrderStatus: (id: string, status: OrderStatus, note?: string) => void;
  updateOrder: (id: string, patch: Partial<Order>) => void;
  upsertCoupon: (c: Coupon) => void;
  deleteCoupon: (code: string) => void;
  moderateReview: (id: string, approved: boolean | null) => void;
  updateSettings: (s: Partial<StoreSettings>) => void;
  toggleCustomerBlocked: (id: string) => void;
  resetDemo: () => void;
}

let activeMarket: Market = "pk";
const seed = (m: Market = activeMarket) =>
  m === "sa"
    ? { ...SA_SEED }
    : {
        products: seedProducts,
        orders: seedOrders,
        customers: seedCustomers,
        reviews: seedReviews,
        coupons: seedCoupons,
        settings: seedSettings,
      };

export function couponDiscount(c: Coupon | undefined, subtotal: number, shipping: number) {
  if (!c || !c.active || subtotal < c.minOrder) return { discount: 0, shipping };
  if (c.type === "percent") return { discount: Math.round((subtotal * c.value) / 100), shipping };
  if (c.type === "fixed") return { discount: Math.min(c.value, subtotal), shipping };
  return { discount: 0, shipping: 0 };
}

export function totals(s: Pick<State, "cart" | "products" | "coupons" | "coupon" | "settings">, method: "standard" | "express" = "standard", payment?: PaymentMethod) {
  const lines = s.cart
    .map((i) => ({ ...i, product: s.products.find((p) => p.id === i.productId)! }))
    .filter((l) => l.product);
  const subtotal = lines.reduce((a, l) => a + l.product.price * l.qty, 0);
  const free = subtotal >= s.settings.freeShippingThreshold;
  let shipping = subtotal === 0 ? 0 : method === "express" ? s.settings.expressShipping : free ? 0 : s.settings.standardShipping;
  const c = s.coupons.find((c) => c.code === s.coupon);
  const r = couponDiscount(c, subtotal, shipping);
  shipping = r.shipping;
  const codFee = payment === "cod" ? s.settings.codFee : 0;
  const total = Math.max(0, subtotal - r.discount + shipping + codFee);
  return { lines, subtotal, discount: r.discount, shipping, codFee, total, count: lines.reduce((a, l) => a + l.qty, 0), toFree: Math.max(0, s.settings.freeShippingThreshold - subtotal) };
}

const now = () => new Date().toISOString();

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...seed(),
      cart: [],
      wishlist: [],
      recent: [],
      hydrated: false,

      addToCart: (productId, size, color, qty = 1) =>
        set((s) => {
          const key = `${productId}|${size}|${color}`;
          const ex = s.cart.find((c) => c.key === key);
          return { cart: ex ? s.cart.map((c) => (c.key === key ? { ...c, qty: c.qty + qty } : c)) : [...s.cart, { key, productId, size, color, qty }] };
        }),
      setQty: (key, qty) => set((s) => ({ cart: s.cart.map((c) => (c.key === key ? { ...c, qty: Math.max(1, Math.min(10, qty)) } : c)) })),
      removeFromCart: (key) => set((s) => ({ cart: s.cart.filter((c) => c.key !== key) })),
      toggleWishlist: (id) => set((s) => ({ wishlist: s.wishlist.includes(id) ? s.wishlist.filter((w) => w !== id) : [...s.wishlist, id] })),
      viewed: (id) => set((s) => ({ recent: [id, ...s.recent.filter((r) => r !== id)].slice(0, 12) })),
      applyCoupon: (code, subtotal) => {
        const c = get().coupons.find((c) => c.code.toUpperCase() === code.trim().toUpperCase());
        if (!c || !c.active) return { ok: false, message: "This code is not valid." };
        if (c.expiresAt && new Date(c.expiresAt) < new Date()) return { ok: false, message: "This code has expired." };
        if (c.usageLimit && c.used >= c.usageLimit) return { ok: false, message: "This code has reached its usage limit." };
        if (subtotal < c.minOrder) return { ok: false, message: `Add Rs ${(c.minOrder - subtotal).toLocaleString()} more to use this code.` };
        set({ coupon: c.code });
        return { ok: true, message: c.type === "percent" ? `${c.value}% off applied` : c.type === "fixed" ? `Rs ${c.value} off applied` : "Free shipping applied" };
      },
      removeCoupon: () => set({ coupon: undefined }),
      placeOrder: ({ address, payment, shippingMethod, notes, paid }) => {
        const s = get();
        const t = totals(s, shippingMethod, payment);
        const id = `LB${Date.now().toString().slice(-7)}`;
        const order: Order = {
          id,
          createdAt: now(),
          customerEmail: address.email.toLowerCase(),
          address,
          lines: t.lines.map((l) => ({ productId: l.productId, name: l.product.name, size: l.size, color: l.color, qty: l.qty, price: l.product.price })),
          subtotal: t.subtotal,
          discount: t.discount,
          shipping: t.shipping + t.codFee,
          total: t.total,
          coupon: s.coupon,
          payment,
          paymentStatus: paid ? "paid" : "unpaid",
          shippingMethod,
          status: "pending",
          history: [{ status: "pending", at: now(), note: "Order received" }],
          notes,
        };
        const products = s.products.map((p) => {
          const ls = t.lines.filter((l) => l.productId === p.id);
          if (!ls.length) return p;
          const stock = { ...p.stock };
          ls.forEach((l) => (stock[l.size] = Math.max(0, (stock[l.size] ?? 0) - l.qty)));
          return { ...p, stock };
        });
        const customers = s.customers.some((c) => c.email === order.customerEmail)
          ? s.customers
          : [...s.customers, { id: `c${s.customers.length + 1}`, name: address.fullName, email: order.customerEmail, phone: address.phone, city: address.city, password: "", createdAt: now(), addresses: [address] }];
        set({
          orders: [order, ...s.orders],
          products,
          customers,
          cart: [],
          coupon: undefined,
          coupons: s.coupons.map((c) => (c.code === s.coupon ? { ...c, used: c.used + 1 } : c)),
        });
        return order;
      },
      register: ({ name, email, phone, password }) => {
        const e = email.trim().toLowerCase();
        const ex = get().customers.find((c) => c.email === e);
        if (ex && ex.password) return { ok: false, message: "An account with this email already exists." };
        const c: Customer = { id: ex?.id ?? `c${get().customers.length + 1}`, name, email: e, phone, city: ex?.city ?? "", password: btoa(password), createdAt: ex?.createdAt ?? now(), addresses: ex?.addresses ?? [] };
        set((s) => ({ customers: ex ? s.customers.map((x) => (x.email === e ? c : x)) : [...s.customers, c], user: { email: e, name } }));
        return { ok: true, message: "Welcome to LIBAAS!" };
      },
      login: (email, password) => {
        const e = email.trim().toLowerCase();
        const c = get().customers.find((c) => c.email === e);
        if (!c || !(c.password === btoa(password) || (c.password === "demo" && password === "demo"))) return { ok: false, message: "Incorrect email or password." };
        if (c.blocked) return { ok: false, message: "This account has been suspended. Please contact support." };
        set({ user: { email: e, name: c.name } });
        return { ok: true, message: `Welcome back, ${c.name.split(" ")[0]}` };
      },
      logout: () => set({ user: undefined }),
      saveAddress: (a) =>
        set((s) => ({ customers: s.customers.map((c) => (c.email === s.user?.email ? { ...c, city: a.city, phone: a.phone, addresses: [a, ...c.addresses.filter((x) => x.address !== a.address)].slice(0, 4) } : c)) })),
      addReview: (r) =>
        set((s) => {
          const verified = s.orders.some((o) => o.customerEmail === s.user?.email && o.lines.some((l) => l.productId === r.productId));
          return { reviews: [{ ...r, id: `r${Date.now()}`, createdAt: now(), approved: false, verified }, ...s.reviews] };
        }),
      cancelOrder: (id) => get().setOrderStatus(id, "cancelled", "Cancelled by customer"),

      adminLogin: (email, password) => {
        if (email.trim().toLowerCase() === "admin@libaas.pk" && password === "admin123") {
          set({ admin: { email } });
          return true;
        }
        return false;
      },
      adminLogout: () => set({ admin: undefined }),
      upsertProduct: (p) => set((s) => ({ products: s.products.some((x) => x.id === p.id) ? s.products.map((x) => (x.id === p.id ? p : x)) : [p, ...s.products] })),
      deleteProduct: (id) => set((s) => ({ products: s.products.filter((p) => p.id !== id), cart: s.cart.filter((c) => c.productId !== id), wishlist: s.wishlist.filter((w) => w !== id) })),
      setStock: (id, size, qty) => set((s) => ({ products: s.products.map((p) => (p.id === id ? { ...p, stock: { ...p.stock, [size]: Math.max(0, qty) } } : p)) })),
      setOrderStatus: (id, status, note) =>
        set((s) => ({
          orders: s.orders.map((o) => {
            if (o.id !== id) return o;
            const restock = (status === "cancelled" || status === "returned") && o.status !== "cancelled" && o.status !== "returned";
            if (restock) {
              // returned/cancelled items go back to inventory
              queueMicrotask(() =>
                set((st) => ({
                  products: st.products.map((p) => {
                    const ls = o.lines.filter((l) => l.productId === p.id);
                    if (!ls.length) return p;
                    const stock = { ...p.stock };
                    ls.forEach((l) => (stock[l.size] = (stock[l.size] ?? 0) + l.qty));
                    return { ...p, stock };
                  }),
                })),
              );
            }
            return {
              ...o,
              status,
              paymentStatus: status === "delivered" && o.payment === "cod" ? "paid" : status === "returned" && o.paymentStatus === "paid" ? "refunded" : o.paymentStatus,
              courier: o.courier ?? (status === "shipped" ? MARKETS[activeMarket].couriers[0] : undefined),
              trackingNo: o.trackingNo ?? (status === "shipped" ? `TRK${Date.now().toString().slice(-8)}` : undefined),
              history: [...o.history, { status, at: now(), note }],
            };
          }),
        })),
      updateOrder: (id, patch) => set((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)) })),
      upsertCoupon: (c) => set((s) => ({ coupons: s.coupons.some((x) => x.code === c.code) ? s.coupons.map((x) => (x.code === c.code ? c : x)) : [c, ...s.coupons] })),
      deleteCoupon: (code) => set((s) => ({ coupons: s.coupons.filter((c) => c.code !== code) })),
      moderateReview: (id, approved) => set((s) => ({ reviews: approved === null ? s.reviews.filter((r) => r.id !== id) : s.reviews.map((r) => (r.id === id ? { ...r, approved } : r)) })),
      updateSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
      toggleCustomerBlocked: (id) => set((s) => ({ customers: s.customers.map((c) => (c.id === id ? { ...c, blocked: !c.blocked } : c)) })),
      resetDemo: () => set({ ...seed(), coupon: undefined }),
    }),
    {
      name: "libaas-store-v2",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: ({ hydrated, ...rest }) => {
        void hydrated;
        return Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== "function")) as Partial<State>;
      },
      onRehydrateStorage: () => () => useStore.setState({ hydrated: true }),
    },
  ),
);

/**
 * Point the store at a market's own saved data (or its seed) and load it.
 * Called once on the client before first use; each market persists under its own key.
 */
export async function loadMarket(m: Market) {
  activeMarket = m;
  if (m !== "pk") {
    const key = MARKETS[m].storageKey;
    // setState below persists immediately, so keep what this market saved last time and put it back before rehydrating
    const saved = localStorage.getItem(key);
    useStore.persist.setOptions({ name: key });
    useStore.setState({ ...seed(m), cart: [], wishlist: [], recent: [], coupon: undefined, user: undefined, admin: undefined });
    if (saved !== null) localStorage.setItem(key, saved);
  }
  await useStore.persist.rehydrate();
}

interface UI {
  cartOpen: boolean;
  searchOpen: boolean;
  menuOpen: boolean;
  tryOn?: { productId: string; color: string };
  toast?: { id: number; text: string };
  set: (p: Partial<Omit<UI, "set" | "notify">>) => void;
  notify: (text: string) => void;
}
export const useUI = create<UI>((set) => ({
  cartOpen: false,
  searchOpen: false,
  menuOpen: false,
  set: (p) => set(p),
  notify: (text) => set({ toast: { id: Date.now(), text } }),
}));
