"use client";
/**
 * Turns a product into a try-on garment: a transparent cut-out texture plus the body landmarks
 * of the person wearing it in that texture.
 *
 * Photo path: run pose + clothes segmentation on the product photo, keep the garment pixels
 * (trimmed to what this product is: top / bottom / full outfit), recolour for other colourways.
 * Fallback: the drawn garment art, whose body anchors are known (see BODY in lib/garment.ts).
 */
import { garmentSvg, svgDataUri } from "@/lib/garment";
import type { Product, Silhouette } from "@/lib/types";
import { imagePose, imageSegmenter, SEG } from "./vision";
import type { LegMode, LM } from "./rig";

export interface GarmentAsset {
  canvas: HTMLCanvasElement;
  landmarks: LM[];
  legMode: LegMode;
  source: "photo" | "art";
}

const LEG_MODE: Record<Silhouette, LegMode> = {
  tee: "none",
  shirt: "none",
  blazer: "none",
  kurta: "skirt",
  kameez: "skirt",
  dress: "skirt",
  unstitched: "skirt",
  coord: "split",
  jeans: "split",
  thobe: "skirt",
  abaya: "skirt",
  bisht: "skirt",
  headwear: "none",
};

const cache = new Map<string, Promise<GarmentAsset>>();

export function prepareGarment(product: Product, colorName: string): Promise<GarmentAsset> {
  const ci = Math.max(0, product.colors.findIndex((c) => c.name === colorName));
  const key = `${product.id}|${ci}|${(product.images ?? []).join(",")}|${product.tryOnImage ?? ""}|${product.silhouette}`;
  let p = cache.get(key);
  if (!p) {
    p = pickPhoto(product)
      .then((pick) => (pick ? fromPhoto(product, pick, ci) : null))
      .catch((e) => (console.info("[try-on] photo cut-out unavailable, using drawn garment:", e?.message ?? e), null))
      .then((a) => a ?? fromArt(product, ci));
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return p;
}

interface Pick { img: HTMLImageElement; lm: LM[]; score: number }

/** Silhouettes that reach the ankle: their photo must show the whole body. */
const LONG: Silhouette[] = ["thobe", "abaya", "bisht", "dress"];
/** Below this, a cut-out tends to tear or float, so the drawn garment looks better. */
const MIN_SCORE = 0.5;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * How good a product photo is as a try-on source, 0–1. The cut-out works best when the model
 * faces the camera, stands straight, keeps the arms down by the body, is fully in frame and alone.
 */
export function scorePhoto(lm: LM[], W: number, H: number, sil: Silhouette, people = 1): number {
  const [ls, rs, lh, rh] = [lm[11], lm[12], lm[23], lm[24]];
  if (ls.v < 0.6 || rs.v < 0.6 || lh.v < 0.4 || rh.v < 0.4) return 0;
  const shW = Math.hypot(rs.x - ls.x, rs.y - ls.y);
  const shY = (ls.y + rs.y) / 2, hipY = (lh.y + rh.y) / 2;
  const T = hipY - shY;
  if (T <= 0) return 0;
  const facing = clamp01((shW / T - 0.3) / 0.2);
  const upright = 1 - clamp01((Math.abs((ls.x + rs.x) / 2 - (lh.x + rh.x) / 2) / T - 0.08) / 0.25);
  const level = 1 - clamp01((Math.abs(ls.y - rs.y) / shW - 0.12) / 0.35);
  // arms: wrists should hang inside the body column, not out to the side (holding a rail, bag, pose)
  const x0 = Math.min(ls.x, rs.x) - shW * 0.45, x1 = Math.max(ls.x, rs.x) + shW * 0.45;
  const arm = (w: LM) => (w.v < 0.3 ? 0.6 : (w.x >= x0 && w.x <= x1 ? 1 : 1 - clamp01(Math.min(Math.abs(w.x - x0), Math.abs(w.x - x1)) / (shW * 0.6))) * (w.y > shY + T * 0.35 ? 1 : 0.5));
  const arms = (arm(lm[15]) + arm(lm[16])) / 2;
  const size = clamp01((T / H - 0.06) / 0.06);
  const ankles = Math.max(lm[27].v, lm[28].v) > 0.4 && Math.max(lm[27].y, lm[28].y) < H * 0.99;
  const full = LONG.includes(sil) ? (ankles ? 1 : 0.8) : 1;
  const alone = people > 1 ? 0.4 : 1;
  // arms held out (on a rail, a bag, a pose) tear the sleeves in the cut-out, so they weigh the most
  return facing * upright * level * (0.3 + 0.7 * arms * arms) * size * full * alone;
}

/** Pick the product photo that makes the cleanest cut-out (only the pinned one, if the product pins one). */
async function pickPhoto(product: Product): Promise<Pick | null> {
  const images = product.images ?? [];
  if (product.tryOnImage === null) return null; // the shop chose the drawn garment for this product
  const pinned = product.tryOnImage !== undefined && images[product.tryOnImage];
  const candidates = pinned ? [pinned] : [...new Set(images)].slice(0, 4);
  if (!candidates.length) return null;
  const pose = await imagePose();
  let best: Pick | null = null;
  for (const src of candidates) {
    const img = await loadImage(src).catch(() => null);
    if (!img) continue;
    const W = img.naturalWidth, H = img.naturalHeight;
    const res = pose.detect(img);
    const lmN = res.landmarks?.[0];
    if (!lmN) continue;
    const lm: LM[] = lmN.map((p) => ({ x: p.x * W, y: p.y * H, v: p.visibility ?? 1 }));
    const score = scorePhoto(lm, W, H, product.silhouette, res.landmarks.length);
    console.info(`[try-on] ${product.name}: photo ${images.indexOf(src)} scores ${score.toFixed(2)}`);
    if (!best || score > best.score) best = { img, lm, score };
  }
  if (!best || best.score < MIN_SCORE) {
    console.info(`[try-on] ${product.name}: no photo is a clean try-on source, using drawn garment`);
    return null;
  }
  return best;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image failed to load"));
    img.src = src;
  });
}

const blank = (): LM[] => Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0 }));
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const hexRgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

async function fromPhoto(product: Product, { img, lm }: Pick, colorIndex: number): Promise<GarmentAsset | null> {
  const seg = await imageSegmenter();
  const W = img.naturalWidth, H = img.naturalHeight;
  const [ls, rs, lh, rh] = [lm[11], lm[12], lm[23], lm[24]];
  if (ls.v < 0.6 || rs.v < 0.6) throw new Error("shoulders not visible");
  const shW = Math.hypot(rs.x - ls.x, rs.y - ls.y);
  const shY = (ls.y + rs.y) / 2, hipY = (lh.y + rh.y) / 2;
  const T = hipY - shY;
  if (T <= 0 || shW / T < 0.35) throw new Error("model is not facing the camera");

  // ---- garment mask from the clothes confidence channel
  const out = seg.segment(img);
  const mask = out.confidenceMasks?.[SEG.clothes];
  if (!mask) throw new Error("segmentation failed");
  const conf = mask.getAsFloat32Array();
  const skin = out.confidenceMasks?.[SEG.bodySkin]?.getAsFloat32Array();
  const mw = mask.width, mh = mask.height;
  out.close();

  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, W, H);
  const px = data.data;

  // keep only the part of the outfit this product is
  const sil = product.silhouette;
  const xs = lm.filter((p) => p.v > 0.4).map((p) => p.x);
  const minX = Math.min(...xs) - shW * 0.7, maxX = Math.max(...xs) + shW * 0.7;
  const topY = shY - T * 0.28;
  const keepY = (y: number) => {
    let k = smooth(topY - T * 0.06, topY + T * 0.06, y);
    if (sil === "tee" || sil === "shirt") k *= 1 - smooth(hipY + T * 0.22, hipY + T * 0.4, y);
    else if (sil === "blazer") k *= 1 - smooth(hipY + T * 0.3, hipY + T * 0.5, y);
    else if (sil === "kurta") k *= 1 - smooth(hipY + T * 0.95, hipY + T * 1.15, y);
    else if (sil === "jeans") k = smooth(hipY - T * 0.3, hipY - T * 0.12, y);
    return k;
  };

  // Tops: below the waist, drop clothing that doesn't look like the garment (the model's trousers).
  // Reference = colour statistics of the chest.
  const topOnly = sil === "tee" || sil === "shirt" || sil === "blazer" || sil === "kurta";
  let ref: { m: number[]; sd: number } | null = null;
  if (topOnly) {
    const m = [0, 0, 0], q = [0, 0, 0];
    let n = 0;
    const x0 = Math.round(Math.min(ls.x, rs.x) + shW * 0.15), x1 = Math.round(Math.max(ls.x, rs.x) - shW * 0.15);
    for (let y = Math.round(shY + T * 0.15); y < shY + T * 0.6; y += 2)
      for (let x = x0; x < x1; x += 2) {
        if (conf[Math.min(mh - 1, Math.floor((y * mh) / H)) * mw + Math.min(mw - 1, Math.floor((x * mw) / W))] < 0.6) continue;
        const i = (y * W + x) * 4;
        for (let c = 0; c < 3; c++) {
          m[c] += px[i + c];
          q[c] += px[i + c] ** 2;
        }
        n++;
      }
    if (n > 50) {
      const mean = m.map((v) => v / n);
      const sd = Math.sqrt(q.reduce((a, v, c) => a + v / n - mean[c] ** 2, 0) / 3);
      ref = { m: mean, sd: Math.max(18, sd) };
    }
  }
  const waist = shY + T * 0.75;

  let bx0 = W, by0 = H, bx1 = 0, by1 = 0, torsoIn = 0, torsoN = 0;
  for (let y = 0; y < H; y++) {
    const ky = keepY(y);
    const my = Math.min(mh - 1, Math.floor((y * mh) / H));
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const kx = smooth(minX, minX + shW * 0.15, x) * (1 - smooth(maxX - shW * 0.15, maxX, x));
      const cf = conf[my * mw + Math.min(mw - 1, Math.floor((x * mw) / W))];
      let a = smooth(0.3, 0.75, cf) * ky * kx;
      if (ref && y > waist && a > 0) {
        const d = Math.hypot(px[i] - ref.m[0], px[i + 1] - ref.m[1], px[i + 2] - ref.m[2]) / ref.sd;
        a *= 1 - smooth(2.5, 4, d) * smooth(waist, waist + T * 0.15, y);
      }
      px[i + 3] = Math.round(a * 255);
      if (a > 0.05) {
        if (x < bx0) bx0 = x;
        if (x > bx1) bx1 = x;
        if (y < by0) by0 = y;
        if (y > by1) by1 = y;
      }
      // coverage check inside the shoulder/hip box
      if (y > shY && y < hipY && x > Math.min(ls.x, rs.x) && x < Math.max(ls.x, rs.x)) {
        torsoN++;
        if (cf > 0.5) torsoIn++;
      }
    }
  }
  if (sil !== "jeans" && torsoN > 0 && torsoIn / torsoN < 0.45) throw new Error("garment not found on the model");
  if (bx1 <= bx0 || by1 <= by0) throw new Error("empty garment mask");

  if (skin) fillHands(px, W, H, skin, mw, mh, lm, keepY);
  if (colorIndex > 0) recolor(px, product.colors[colorIndex].hex);
  ctx.putImageData(data, 0, 0);

  // crop to the garment (+ padding so the mesh has room)
  const pad = Math.round(shW * 0.1);
  bx0 = Math.max(0, bx0 - pad);
  by0 = Math.max(0, by0 - pad);
  bx1 = Math.min(W - 1, bx1 + pad);
  by1 = Math.min(H - 1, by1 + pad);
  const cw = bx1 - bx0 + 1, ch = by1 - by0 + 1;
  const crop = document.createElement("canvas");
  crop.width = cw;
  crop.height = ch;
  crop.getContext("2d")!.drawImage(c, bx0, by0, cw, ch, 0, 0, cw, ch);
  return { canvas: crop, landmarks: lm.map((p) => ({ x: p.x - bx0, y: p.y - by0, v: p.v })), legMode: LEG_MODE[sil], source: "photo" };
}

/**
 * The product model's hands and forearms in front of the garment leave holes in the cut-out.
 * Bare skin inside the torso (between the shoulder→hip side lines, extended down for long garments)
 * is treated as garment and its colour is inpainted from the surrounding fabric (push-pull fill).
 */
function fillHands(px: Uint8ClampedArray, W: number, H: number, skin: Float32Array, mw: number, mh: number, lm: LM[], keepY: (y: number) => number) {
  const [ls, rs, lh, rh] = [lm[11], lm[12], lm[23], lm[24]];
  // left/right side lines; orientation-independent via min/max per row
  const side = (a: LM, b: LM, y: number) => a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y || 1);
  const shY = (ls.y + rs.y) / 2, T = (lh.y + rh.y) / 2 - shY;
  const yMin = shY + T * 0.12;
  const fill = new Uint8Array(W * H);
  let any = false;
  for (let y = Math.ceil(yMin); y < H; y++) {
    if (keepY(y) < 0.5) continue;
    const xa = side(ls, lh, y), xb = side(rs, rh, y);
    const x0 = Math.max(0, Math.floor(Math.min(xa, xb) + T * 0.02)), x1 = Math.min(W - 1, Math.ceil(Math.max(xa, xb) - T * 0.02));
    const my = Math.min(mh - 1, Math.floor((y * mh) / H));
    for (let x = x0; x <= x1; x++) {
      const i = y * W + x;
      if (px[i * 4 + 3] > 200) continue;
      if (skin[my * mw + Math.min(mw - 1, Math.floor((x * mw) / W))] < 0.4) continue;
      fill[i] = 1;
      any = true;
    }
  }
  if (!any) return;
  // push-pull: average known garment colours down a pyramid, pull them back up into the holes
  type Lv = { w: number; h: number; c: Float32Array; a: Float32Array };
  const l0: Lv = { w: W, h: H, c: new Float32Array(W * H * 3), a: new Float32Array(W * H) };
  for (let i = 0; i < W * H; i++) {
    const a = fill[i] ? 0 : px[i * 4 + 3] / 255 > 0.6 ? 1 : 0;
    l0.a[i] = a;
    for (let c = 0; c < 3; c++) l0.c[i * 3 + c] = px[i * 4 + c] * a;
  }
  const levels = [l0];
  while (levels.at(-1)!.w > 2 && levels.at(-1)!.h > 2) {
    const s = levels.at(-1)!;
    const w = Math.ceil(s.w / 2), h = Math.ceil(s.h / 2);
    const d: Lv = { w, h, c: new Float32Array(w * h * 3), a: new Float32Array(w * h) };
    for (let y = 0; y < s.h; y++)
      for (let x = 0; x < s.w; x++) {
        const si = y * s.w + x, di = (y >> 1) * w + (x >> 1);
        d.a[di] += s.a[si] / 4;
        for (let c = 0; c < 3; c++) d.c[di * 3 + c] += s.c[si * 3 + c] / 4;
      }
    levels.push(d);
  }
  for (let k = levels.length - 2; k >= 0; k--) {
    const s = levels[k], up = levels[k + 1];
    for (let y = 0; y < s.h; y++)
      for (let x = 0; x < s.w; x++) {
        const i = y * s.w + x, ui = (y >> 1) * up.w + (x >> 1);
        const miss = 1 - Math.min(1, s.a[i]);
        if (miss <= 0) continue;
        // the coarser level is already filled (coarse-to-fine), so its colour is c/a
        const ua = up.a[ui];
        if (ua <= 0) continue;
        s.a[i] += miss;
        for (let c = 0; c < 3; c++) s.c[i * 3 + c] += (miss * up.c[ui * 3 + c]) / ua;
      }
  }
  for (let i = 0; i < W * H; i++) {
    if (!fill[i]) continue;
    const a = l0.a[i] || 1;
    for (let c = 0; c < 3; c++) px[i * 4 + c] = l0.c[i * 3 + c] / a;
    px[i * 4 + 3] = 255;
  }
}

/** Luminance-preserving recolour: keeps folds, shadows, prints and embroidery texture, moves the base colour. */
function recolor(px: Uint8ClampedArray, hex: string) {
  const [tr, tg, tb] = hexRgb(hex);
  let sum = 0, n = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 128) continue;
    sum += (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255;
    n++;
  }
  const mean = n ? sum / n : 0.5;
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    const l = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255;
    const d = (l - mean) * 0.95;
    px[i] = Math.max(0, Math.min(255, (tr + d) * 255));
    px[i + 1] = Math.max(0, Math.min(255, (tg + d) * 255));
    px[i + 2] = Math.max(0, Math.min(255, (tb + d) * 255));
  }
}

async function fromArt(product: Product, colorIndex: number): Promise<GarmentAsset> {
  const S = 3; // 200x300 body box -> 600x900 texture
  const svg = garmentSvg(product, product.colors[colorIndex] ?? product.colors[0], { view: "tryon" }).replace("<svg ", `<svg width="${200 * S}" height="${300 * S}" `);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error("art failed"));
    i.src = svgDataUri(svg);
  });
  const c = document.createElement("canvas");
  c.width = 200 * S;
  c.height = 300 * S;
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  // The drawn figure faces the camera, so the wearer's left side is on the image's right.
  const lm = blank();
  const set = (i: number, x: number, y: number) => (lm[i] = { x: x * S, y: y * S, v: 1 });
  set(11, 140, 50);
  set(12, 60, 50);
  set(23, 128, 150);
  set(24, 72, 150);
  set(25, 122, 220);
  set(26, 78, 220);
  set(27, 118, 290);
  set(28, 82, 290);
  const lower = ["jeans", "coord", "kameez", "dress", "thobe", "abaya", "bisht"].includes(product.silhouette);
  if (!lower) [25, 26, 27, 28].forEach((i) => (lm[i].v = 0));
  return { canvas: c, landmarks: lm, legMode: LEG_MODE[product.silhouette], source: "art" };
}
