/**
 * Size advice for the try-on.
 *
 * Inputs: the shopper's height (they type it; a camera can't measure absolute size reliably)
 * and their body proportions from the pose (shoulder breadth relative to height, which the
 * camera *can* measure). Long garments (thobes, abayas) are sized by length, so height decides;
 * everything else (S–XXL) by shoulder breadth.
 */
import type { Gender, Product } from "@/lib/types";

export interface FitAdvice {
  /** The size that suits the shopper best (one of product.sizes). */
  best: string;
  /** Chosen size minus best size, in size steps (+ = bigger). */
  steps: number;
  /** How the chosen size will look. */
  verdict: "perfect" | "short" | "long" | "tight" | "loose";
  /** Visual change for the try-on: extra length (torso lengths) and width multiplier. */
  render: { length: number; width: number };
}

// Length sizes (inches) by maximum height in cm, from the size guide.
const THOBE: [string, number][] = [["52", 160], ["54", 165], ["56", 172], ["58", 178], ["60", 184], ["62", Infinity]];
const ABAYA: [string, number][] = [["50", 150], ["52", 155], ["54", 160], ["56", 165], ["58", 170], ["60", Infinity]];
// Letter sizes by maximum shoulder breadth in cm.
const LETTERS: Record<Gender, [string, number][]> = {
  men: [["XS", 40], ["S", 42.5], ["M", 45], ["L", 47.5], ["XL", 50], ["XXL", Infinity]],
  women: [["XS", 35.5], ["S", 37.5], ["M", 39.5], ["L", 41.5], ["XL", 43.5], ["XXL", Infinity]],
};

/** Shoulder breadth in cm from the pose ratio (shoulder joints ÷ height) and the shopper's height. */
export const shoulderCm = (ratio: number, heightCm: number) => ratio * heightCm * 1.18;

export function lengthSized(p: Pick<Product, "sizes">) {
  return p.sizes.every((s) => /^\d+$/.test(s));
}

export function adviseSize(p: Pick<Product, "sizes" | "gender" | "category">, chosen: string, heightCm: number, ratio: number | null): FitAdvice | null {
  if (!p.sizes.length || p.sizes.length === 1) return null;
  const byLength = lengthSized(p);
  let best: string;
  if (byLength) {
    const chart = p.category === "abayas" ? ABAYA : THOBE;
    best = (chart.find(([, max]) => heightCm <= max) ?? chart[chart.length - 1])[0];
  } else {
    if (ratio === null) return null;
    const cm = shoulderCm(ratio, heightCm);
    best = (LETTERS[p.gender].find(([, max]) => cm <= max) ?? ["XXL"])[0];
  }
  // snap to the closest size this product actually has
  const order = byLength ? p.sizes.map(Number) : p.sizes.map((s) => LETTERS.men.findIndex(([l]) => l === s));
  const target = byLength ? Number(best) : LETTERS.men.findIndex(([l]) => l === best);
  const bi = order.reduce((b, v, i) => (Math.abs(v - target) < Math.abs(order[b] - target) ? i : b), 0);
  best = p.sizes[bi];
  const ci = Math.max(0, p.sizes.indexOf(chosen));
  const steps = ci - bi;
  const verdict = steps === 0 ? "perfect" : byLength ? (steps > 0 ? "long" : "short") : steps > 0 ? "loose" : "tight";
  return {
    best,
    steps,
    verdict,
    // one length size ≈ 2 in ≈ a tenth of the torso; one letter size ≈ 6% wider
    render: byLength ? { length: steps * 0.1, width: 1 + steps * 0.015 } : { length: steps * 0.03, width: 1 + steps * 0.06 },
  };
}

/** Shoulder-joint breadth ÷ height from MediaPipe world landmarks (same estimate as the 3D try-on). */
export function ratioFromPose(world: { x: number; y: number; z: number }[], lm: { visibility?: number }[]): number | null {
  if (!world?.length || (lm[11]?.visibility ?? 0) < 0.5 || (lm[12]?.visibility ?? 0) < 0.5) return null;
  const d = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const mid = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });
  const torso = d(mid(world[11], world[12]), mid(world[23], world[24]));
  const ankles = (lm[27]?.visibility ?? 0) > 0.5 && (lm[28]?.visibility ?? 0) > 0.5;
  const height = ankles ? d(world[0], mid(world[27], world[28])) / 0.88 : torso / 0.3;
  return height > 0 ? d(world[11], world[12]) / height : null;
}
