"use client";
/**
 * LIBAAS-VTON in the browser: our own try-on model (tools/tryon-model), run on every camera frame
 * with onnxruntime-web (WebGPU when available, else WebAssembly). Nothing leaves the device.
 *
 * The input preparation below is a line-by-line port of tools/tryon-model/lvton/{pose,agnostic,prep}.py:
 * keep the two in sync, or the model sees different inputs than it was trained on.
 */
import type { InferenceSession } from "onnxruntime-web";

export const MODEL_URL = "/models/libaas_vton_256.onnx";
export const H = 256;
export const W = 192;
const KEYPOINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const LIMBS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
const POSE_CH = KEYPOINTS.length + 1;
export const PERSON_CH = 3 + POSE_CH + 1;
const SEG = { bg: 0, hair: 1, body: 2, face: 3, clothes: 4 };

export type Kind = "top" | "full";
/** Landmarks normalised to the crop: x, y in [0,1], v = visibility. */
export type Pt = { x: number; y: number; v: number };

// ---------------------------------------------------------------- model
let session: Promise<{ s: InferenceSession; backend: "webgpu" | "wasm" }> | null = null;

/** Loads the model once. Rejects with "missing" if the model file isn't deployed yet. */
export function loadModel() {
  session ??= (async () => {
    const head = await fetch(MODEL_URL, { method: "HEAD" });
    if (!head.ok) throw new Error("missing");
    const ort = await import("onnxruntime-web/webgpu");
    ort.env.wasm.wasmPaths = "/ort/";
    ort.env.wasm.numThreads = typeof crossOriginIsolated !== "undefined" && crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
    const opts = { graphOptimizationLevel: "all" as const };
    if ("gpu" in navigator) {
      try {
        return { s: await ort.InferenceSession.create(MODEL_URL, { ...opts, executionProviders: ["webgpu"] }), backend: "webgpu" as const };
      } catch {
        /* fall back to WebAssembly */
      }
    }
    return { s: await ort.InferenceSession.create(MODEL_URL, { ...opts, executionProviders: ["wasm"] }), backend: "wasm" as const };
  })().catch((e) => {
    session = null;
    throw e;
  });
  return session;
}

export async function runModel(s: InferenceSession, person: Float32Array, cloth: Float32Array, clothMask: Float32Array) {
  const { Tensor } = await import("onnxruntime-web/webgpu");
  const out = await s.run({
    person: new Tensor("float32", person, [1, PERSON_CH, H, W]),
    cloth: new Tensor("float32", cloth, [1, 3, H, W]),
    cloth_mask: new Tensor("float32", clothMask, [1, 1, H, W]),
  });
  return out.tryon.data as Float32Array; // (3, H, W) in [-1, 1]
}

// ---------------------------------------------------------------- pose.py
function poseMaps(lm: Pt[] | null, out: Float32Array, offset: number) {
  if (!lm) return;
  const s = 0.035 * H, inv = 1 / (2 * s * s);
  const gy = new Float32Array(H), gx = new Float32Array(W);
  KEYPOINTS.forEach((k, c) => {
    const p = lm[k];
    if (!p || p.v <= 0.5) return;
    const px = p.x * W, py = p.y * H;
    for (let y = 0; y < H; y++) gy[y] = Math.exp(-((y - py) ** 2) * inv);
    for (let x = 0; x < W; x++) gx[x] = Math.exp(-((x - px) ** 2) * inv);
    const base = offset + c * H * W;
    for (let y = 0; y < H; y++) {
      const row = base + y * W, a = gy[y];
      if (a < 1e-6) continue;
      for (let x = 0; x < W; x++) out[row + x] = a * gx[x];
    }
  });
  // skeleton at half resolution, upsampled ×2 (nearest)
  const h2 = (H + 1) >> 1, w2 = (W + 1) >> 1, sk = new Float32Array(h2 * w2), invL = 1 / (2 * (0.5 * s) ** 2);
  for (const [a, b] of LIMBS) {
    const A = lm[a], B = lm[b];
    if (!A || !B || A.v <= 0.5 || B.v <= 0.5) continue;
    const ax = A.x * W, ay = A.y * H, dx = B.x * W - ax, dy = B.y * H - ay, dd = dx * dx + dy * dy + 1e-6;
    for (let j = 0; j < h2; j++) {
      const yy = j * 2 + 0.5;
      for (let i = 0; i < w2; i++) {
        const xx = i * 2 + 0.5;
        const t = Math.min(1, Math.max(0, ((xx - ax) * dx + (yy - ay) * dy) / dd));
        const d2 = (xx - ax - t * dx) ** 2 + (yy - ay - t * dy) ** 2;
        const v = Math.exp(-d2 * invL);
        if (v > sk[j * w2 + i]) sk[j * w2 + i] = v;
      }
    }
  }
  const base = offset + KEYPOINTS.length * H * W;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[base + y * W + x] = sk[(y >> 1) * w2 + (x >> 1)];
}

// ---------------------------------------------------------------- agnostic.py
function dilate(m: Uint8Array, r: number): Uint8Array {
  if (r <= 0) return m;
  const out = new Uint8Array(m);
  const offs: [number, number][] = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) offs.push([dx, dy]);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!m[y * W + x]) continue;
      for (const [dx, dy] of offs) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && xx < W && yy >= 0 && yy < H) out[yy * W + xx] = 1;
      }
    }
  return out;
}

/** The area the new garment will cover (1 = replace). */
export function garmentRegion(seg: Uint8Array, lm: Pt[] | null, kind: Kind): Uint8Array {
  const r = Math.max(1, Math.floor(H / 64));
  let region: Uint8Array = new Uint8Array(H * W);
  if (!lm) {
    for (let i = 0; i < H * W; i++) region[i] = seg[i] === SEG.clothes ? 1 : 0;
    return dilate(region, r);
  }
  const shY = Math.min(lm[11].y, lm[12].y) * H, hipY = Math.max(lm[23].y, lm[24].y) * H;
  const torso = Math.max(hipY - shY, H * 0.1), top = shY - 0.12 * torso;
  let bottom = hipY + 0.25 * torso;
  if (kind === "full") {
    const ank = [27, 28].filter((k) => lm[k].v > 0.5).map((k) => lm[k].y * H);
    bottom = ank.length ? Math.max(...ank) : H;
  }
  for (let y = 0; y < H; y++) {
    if (y < top || y > bottom) continue;
    for (let x = 0; x < W; x++) {
      const c = seg[y * W + x];
      region[y * W + x] = (c === SEG.clothes || c === SEG.body) && c !== SEG.face && c !== SEG.hair ? 1 : 0;
    }
  }
  region = dilate(region, r);
  for (let i = 0; i < H * W; i++) if (seg[i] === SEG.face) region[i] = 0;
  return region;
}

// ---------------------------------------------------------------- prep.py
/** rgba: H×W RGBA pixels of the shopper crop; seg: H×W labels. Returns the 18-channel person tensor + region. */
export function buildPerson(rgba: Uint8ClampedArray, seg: Uint8Array, lm: Pt[] | null, kind: Kind) {
  const region = garmentRegion(seg, lm, kind);
  const person = new Float32Array(PERSON_CH * H * W);
  const N = H * W;
  for (let i = 0; i < N; i++) {
    const keep = region[i] ? 0 : 1;
    person[i] = keep * (rgba[i * 4] / 127.5 - 1);
    person[N + i] = keep * (rgba[i * 4 + 1] / 127.5 - 1);
    person[2 * N + i] = keep * (rgba[i * 4 + 2] / 127.5 - 1);
    person[(3 + POSE_CH) * N + i] = seg[i] !== SEG.bg ? 1 : 0;
  }
  poseMaps(lm, person, 3 * N);
  return { person, region };
}

/** Garment image (RGBA, transparent background) → cloth + mask tensors, centred like the training photos. */
export function buildCloth(garment: CanvasImageSource & { width: number; height: number }) {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  const k = Math.min((W * 0.86) / garment.width, (H * 0.86) / garment.height);
  const gw = garment.width * k, gh = garment.height * k;
  g.drawImage(garment, (W - gw) / 2, (H - gh) / 2, gw, gh);
  const px = g.getImageData(0, 0, W, H).data, N = H * W;
  const cloth = new Float32Array(3 * N), mask = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const m = px[i * 4 + 3] > 127 ? 1 : 0;
    mask[i] = m;
    for (let ch = 0; ch < 3; ch++) cloth[ch * N + i] = m * (px[i * 4 + ch] / 127.5 - 1);
  }
  return { cloth, mask };
}

/** Model output (3, H, W) in [-1,1] → RGBA with alpha = soft garment region (for compositing). */
export function toImageData(out: Float32Array, region: Uint8Array) {
  const N = H * W, img = new ImageData(W, H);
  for (let i = 0; i < N; i++) {
    img.data[i * 4] = (out[i] + 1) * 127.5;
    img.data[i * 4 + 1] = (out[N + i] + 1) * 127.5;
    img.data[i * 4 + 2] = (out[2 * N + i] + 1) * 127.5;
    img.data[i * 4 + 3] = region[i] ? 255 : 0;
  }
  return img;
}

/** Argmax of MediaPipe's 6 confidence masks, sampled down to H×W. */
export function labelsFromMasks(masks: { getAsFloat32Array(): Float32Array; width: number; height: number }[]) {
  const mw = masks[0].width, mh = masks[0].height;
  const ch = masks.map((m) => m.getAsFloat32Array());
  const seg = new Uint8Array(H * W);
  for (let y = 0; y < H; y++) {
    const my = Math.min(mh - 1, Math.floor(((y + 0.5) * mh) / H));
    for (let x = 0; x < W; x++) {
      const k = my * mw + Math.min(mw - 1, Math.floor(((x + 0.5) * mw) / W));
      let best = 0, bv = -1;
      for (let c = 0; c < ch.length; c++) {
        if (ch[c][k] > bv) {
          bv = ch[c][k];
          best = c;
        }
      }
      seg[y * W + x] = best;
    }
  }
  return seg;
}
