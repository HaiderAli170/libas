import type { ImageSegmenterResult } from "@mediapipe/tasks-vision";
import { SEG } from "./vision";
import type { LM } from "./rig";

const HANDS = [
  [15, 17, 19, 21],
  [16, 18, 20, 22],
] as const;

/**
 * Builds a small occlusion mask (255 = the shopper is in front of the garment):
 * hair and face everywhere, bare skin only around the hands (so hands resting on the chest
 * or hips sit on top of the fabric, but bare arms don't punch holes through long sleeves).
 * @param lm shopper landmarks in source pixel space (srcW x srcH)
 * @param prev previous mask of the same size for temporal smoothing
 */
export function buildOcclusion(res: ImageSegmenterResult, lm: LM[] | undefined, srcW: number, srcH: number, prev?: { data: Uint8Array; w: number; h: number } | null) {
  const masks = res.confidenceMasks;
  if (!masks || masks.length < 4) return null;
  const mw = masks[0].width, mh = masks[0].height;
  const hair = masks[SEG.hair].getAsFloat32Array();
  const face = masks[SEG.faceSkin].getAsFloat32Array();
  const skin = masks[SEG.bodySkin].getAsFloat32Array();
  const step = Math.max(1, Math.ceil(mw / 192));
  const w = Math.floor(mw / step), h = Math.floor(mh / step);
  const sx = mw / srcW, sy = mh / srcH;

  const hands: { x: number; y: number; r2: number }[] = [];
  if (lm) {
    for (const ids of HANDS) {
      const wr = lm[ids[0]];
      if (!wr || wr.v < 0.5) continue;
      let cx = 0, cy = 0;
      ids.forEach((i) => ((cx += lm[i].x), (cy += lm[i].y)));
      cx /= ids.length;
      cy /= ids.length;
      const tip = lm[ids[2]];
      const r = Math.max(Math.hypot(tip.x - wr.x, tip.y - wr.y) * 2.2, srcW * 0.05);
      hands.push({ x: cx * sx, y: cy * sy, r2: (r * sx) ** 2 });
    }
  }

  const keep = prev && prev.w === w && prev.h === h ? prev.data : null;
  const out = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) {
    const my = j * step;
    for (let i = 0; i < w; i++) {
      const mx = i * step;
      const k = my * mw + mx;
      let o = Math.max(hair[k], face[k]);
      if (hands.length && skin[k] > 0.2) {
        for (const hd of hands) {
          const d2 = (mx - hd.x) ** 2 + (my - hd.y) ** 2;
          if (d2 < hd.r2) o = Math.max(o, skin[k] * (1 - d2 / hd.r2) * 1.6);
        }
      }
      o = Math.min(1, Math.max(0, (o - 0.35) / 0.4)); // sharpen
      const v = o * 255;
      out[j * w + i] = keep ? (keep[j * w + i] * 0.4 + v * 0.6) | 0 : v | 0;
    }
  }
  return { data: out, w, h };
}
