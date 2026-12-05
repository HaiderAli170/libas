import clsx, { type ClassValue } from "clsx";
import { getLang, getMarket, market } from "./market";
export const cn = (...c: ClassValue[]) => clsx(c);
/** Price in the current market's currency. Arabic UI shows "199 ر.س". */
export const money = (n: number) => {
  const m = market();
  const v = Math.round(n).toLocaleString(m.currency === "PKR" ? "en-PK" : "en-US");
  if (m.currency === "PKR") return "Rs " + v;
  return getLang() === "ar" ? `${v} ر.س` : `SAR ${v}`;
};
export const uid = (p = "") => p + Math.random().toString(36).slice(2, 8).toUpperCase();
const dateLocale = () => (getLang() === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : getMarket() === "sa" ? "en-GB" : "en-PK");
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(dateLocale(), { day: "numeric", month: "short", year: "numeric" });
export const fmtDateTime = (iso: string) => new Date(iso).toLocaleString(dateLocale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export function deliveryWindow(city: string, express = false) {
  const m = market();
  const major = m.majorCities.includes(city);
  const [a, b] = m.code === "sa" ? (express ? [0, 1] : major ? [1, 2] : [2, 4]) : express ? [1, 2] : major ? [2, 3] : [3, 5];
  const d = (n: number) => (n === 0 ? (getLang() === "ar" ? "اليوم" : "Today") : new Date(Date.now() + n * 86400000).toLocaleDateString(dateLocale(), { weekday: "short", day: "numeric", month: "short" }));
  return `${d(a)} – ${d(b)}`;
}
