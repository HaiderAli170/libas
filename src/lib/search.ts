import { CATEGORY_META } from "./data";
import type { Product } from "./types";

const SYN: Record<string, string> = { shalwar: "shalwar-kameez", kameez: "shalwar-kameez", suit: "suits", tee: "t-shirts", tshirt: "t-shirts", denim: "jeans", frock: "dresses", gown: "dresses", lawn: "lawn", ladies: "women", gents: "men", female: "women", male: "men" };

export function searchProducts(products: Product[], q: string) {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean).map((t) => SYN[t] ?? t);
  return products
    .filter((p) => p.active)
    .map((p) => {
      const hay = [p.name, p.fabric, p.category, CATEGORY_META[p.category].label, p.gender, p.pattern, ...p.tags, ...p.colors.map((c) => c.name)].join(" ").toLowerCase();
      let score = 0;
      for (const t of terms) {
        if ((t === "men" || t === "women") && t !== p.gender) return { p, score: -1 };
        if (t === p.gender) score += 2;
        else if (hay.includes(t)) score += p.name.toLowerCase().includes(t) ? 3 : 1;
        else if (t.length > 3 && hay.includes(t.slice(0, -1))) score += 1;
        else return { p, score: -1 };
      }
      return { p, score: score + (p.bestseller ? 0.5 : 0) };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.p);
}
