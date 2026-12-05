import clsx, { type ClassValue } from "clsx";
export const cn = (...c: ClassValue[]) => clsx(c);
export const pkr = (n: number) => "Rs " + Math.round(n).toLocaleString("en-PK");
export const uid = (p = "") => p + Math.random().toString(36).slice(2, 8).toUpperCase();
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });
export const fmtDateTime = (iso: string) => new Date(iso).toLocaleString("en-PK", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export function deliveryWindow(city: string, express = false) {
  const major = ["Karachi", "Lahore", "Islamabad", "Rawalpindi"].includes(city);
  const [a, b] = express ? [1, 2] : major ? [2, 3] : [3, 5];
  const d = (n: number) => new Date(Date.now() + n * 86400000).toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "short" });
  return `${d(a)} – ${d(b)}`;
}
