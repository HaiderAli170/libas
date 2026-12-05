import type { Order, Product } from "./types";
import { CATEGORY_META, PAYMENT_LABEL } from "./data";

const DAY = 86400000;
export const valid = (o: Order) => o.status !== "cancelled" && o.status !== "returned";

export function kpis(orders: Order[], days = 30, now = Date.now()) {
  const inRange = (o: Order, a: number, b: number) => { const t = new Date(o.createdAt).getTime(); return t > now - a * DAY && t <= now - b * DAY; };
  const cur = orders.filter((o) => valid(o) && inRange(o, days, 0));
  const prev = orders.filter((o) => valid(o) && inRange(o, days * 2, days));
  const rev = (l: Order[]) => l.reduce((a, o) => a + o.total, 0);
  const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0);
  return {
    revenue: rev(cur), revenueDelta: pct(rev(cur), rev(prev)),
    orders: cur.length, ordersDelta: pct(cur.length, prev.length),
    aov: cur.length ? rev(cur) / cur.length : 0, aovDelta: pct(cur.length ? rev(cur) / cur.length : 0, prev.length ? rev(prev) / prev.length : 0),
    customers: new Set(cur.map((o) => o.customerEmail)).size,
  };
}

export function dailyRevenue(orders: Order[], days = 30, now = Date.now()) {
  return Array.from({ length: days }, (_, i) => {
    const start = new Date(now - (days - 1 - i) * DAY);
    start.setHours(0, 0, 0, 0);
    const end = start.getTime() + DAY;
    const value = orders.filter((o) => valid(o) && new Date(o.createdAt).getTime() >= start.getTime() && new Date(o.createdAt).getTime() < end).reduce((a, o) => a + o.total, 0);
    return { label: start.toLocaleDateString("en-PK", { day: "numeric", month: "short" }), value };
  });
}

export function byCategory(orders: Order[], products: Product[]) {
  const m = new Map<string, number>();
  orders.filter(valid).forEach((o) => o.lines.forEach((l) => { const p = products.find((p) => p.id === l.productId); const k = p ? CATEGORY_META[p.category].label : "Other"; m.set(k, (m.get(k) ?? 0) + l.price * l.qty); }));
  return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}
export function byCity(orders: Order[]) {
  const m = new Map<string, number>();
  orders.filter(valid).forEach((o) => m.set(o.address.city, (m.get(o.address.city) ?? 0) + o.total));
  return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}
export function byPayment(orders: Order[]) {
  const m = new Map<string, number>();
  orders.filter(valid).forEach((o) => m.set(PAYMENT_LABEL[o.payment], (m.get(PAYMENT_LABEL[o.payment]) ?? 0) + 1));
  return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}
export function topProducts(orders: Order[], products: Product[]) {
  const m = new Map<string, { units: number; revenue: number }>();
  orders.filter(valid).forEach((o) => o.lines.forEach((l) => { const c = m.get(l.productId) ?? { units: 0, revenue: 0 }; c.units += l.qty; c.revenue += l.qty * l.price; m.set(l.productId, c); }));
  return [...m.entries()].map(([id, v]) => ({ product: products.find((p) => p.id === id), ...v })).filter((x) => x.product).sort((a, b) => b.revenue - a.revenue);
}
