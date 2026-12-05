/**
 * 2D garment rig: a dense mesh over the garment cut-out, skinned to the body.
 *
 *  - torso: bilinear map of the shoulder/hip quad (handles width, height, lean and turn)
 *  - arms : shoulder→elbow→wrist chains (sleeves follow the arms)
 *  - legs : hip→knee→ankle chains; "split" for trousers/jeans, "skirt" (averaged) for kameez, dresses
 *
 * Source landmarks come from the product photo, target landmarks from the shopper each frame.
 * Landmark indices are MediaPipe Pose (11/12 shoulders, 13/14 elbows, 15/16 wrists, 23/24 hips, 25/26 knees, 27/28 ankles).
 * Both spaces must have the same handedness (we work in un-mirrored camera space and mirror at draw time).
 */

export type V2 = { x: number; y: number };
export type LM = V2 & { v: number };

const L = { ls: 11, rs: 12, le: 13, re: 14, lw: 15, rw: 16, lh: 23, rh: 24, lk: 25, rk: 26, la: 27, ra: 28 } as const;
const CHAINS = [
  [L.ls, L.le, L.lw],
  [L.rs, L.re, L.rw],
  [L.lh, L.lk, L.la],
  [L.rh, L.rk, L.ra],
] as const;

export type LegMode = "split" | "skirt" | "none";

const sub = (a: V2, b: V2): V2 => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (a: V2, b: V2) => a.x * b.x + a.y * b.y;
const cross = (a: V2, b: V2) => a.x * b.y - a.y * b.x;
const len = (a: V2) => Math.hypot(a.x, a.y);
const mid = (a: V2, b: V2): V2 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
function segDist(p: V2, a: V2, b: V2) {
  const d = sub(b, a);
  const t = Math.min(1, Math.max(0, dot(sub(p, a), d) / Math.max(1e-6, dot(d, d))));
  return len(sub(p, { x: a.x + d.x * t, y: a.y + d.y * t }));
}

function bilinear(A: V2, B: V2, C: V2, D: V2, u: number, v: number): V2 {
  // A=left shoulder, B=right shoulder, C=right hip, D=left hip
  return {
    x: (1 - v) * ((1 - u) * A.x + u * B.x) + v * ((1 - u) * D.x + u * C.x),
    y: (1 - v) * ((1 - u) * A.y + u * B.y) + v * ((1 - u) * D.y + u * C.y),
  };
}
/** Newton solve for (u,v) such that bilinear(u,v) = p. Works outside the quad (extrapolation). */
function invBilinear(A: V2, B: V2, C: V2, D: V2, p: V2) {
  let u = 0.5, v = 0.5;
  for (let i = 0; i < 12; i++) {
    const q = bilinear(A, B, C, D, u, v);
    const r = sub(q, p);
    const du = { x: (1 - v) * (B.x - A.x) + v * (C.x - D.x), y: (1 - v) * (B.y - A.y) + v * (C.y - D.y) };
    const dv = { x: (1 - u) * (D.x - A.x) + u * (C.x - B.x), y: (1 - u) * (D.y - A.y) + u * (C.y - B.y) };
    const det = du.x * dv.y - du.y * dv.x;
    if (Math.abs(det) < 1e-9) break;
    u -= (r.x * dv.y - r.y * dv.x) / det;
    v -= (du.x * r.y - du.y * r.x) / det;
  }
  return { u, v };
}

interface ChainVert {
  w: number; // chain influence 0..1
  a: number; // upper-bone share (rest goes to the lower bone)
  up: [number, number]; // similarity coords relative to upper bone
  lo: [number, number]; // relative to lower bone
}

export interface Rig {
  cols: number;
  rows: number;
  /** texture coords 0..1 per vertex */
  uv: Float32Array;
  indices: Uint16Array;
  /** per vertex torso (u,v) */
  tuv: Float32Array;
  chains: (ChainVert[] | null)[];
  legMode: LegMode;
  /** smoothed per-chain enable factor, so sleeves don't pop when an elbow is briefly lost */
  enable: number[];
}

const vis = (p: LM | undefined, t = 0.5) => !!p && p.v >= t;

/**
 * @param src landmarks in garment-texture pixel space
 * @param w,h garment texture size
 */
export function buildRig(src: LM[], w: number, h: number, legMode: LegMode, alphaAt?: (x: number, y: number) => number, cols = 26, rows = 38): Rig {
  const A = src[L.ls], B = src[L.rs], C = src[L.rh], D = src[L.lh];
  const W = len(sub(B, A));
  const T = len(sub(mid(C, D), mid(A, B)));
  const centre = mid(mid(A, B), mid(C, D));
  const n = cols * rows;
  const uv = new Float32Array(n * 2);
  const tuv = new Float32Array(n * 2);
  const chains: (ChainVert[] | null)[] = CHAINS.map(() => null);

  const pts: V2[] = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      uv[k * 2] = i / (cols - 1);
      uv[k * 2 + 1] = j / (rows - 1);
      const p = { x: uv[k * 2] * w, y: uv[k * 2 + 1] * h };
      pts.push(p);
      const t = invBilinear(A, B, C, D, p);
      tuv[k * 2] = t.u;
      tuv[k * 2 + 1] = t.v;
    }

  const hipMid = mid(C, D), shMid = mid(A, B);
  const axis = sub(hipMid, shMid);
  const axisN = { x: axis.x / (len(axis) || 1), y: axis.y / (len(axis) || 1) };
  const hipAxis = sub(C, D); // left hip -> right hip

  CHAINS.forEach(([a, b, c], ci) => {
    const isArm = ci < 2;
    if (!isArm && legMode === "none") return;
    const P0 = src[a], P1 = src[b], P2 = src[c];
    if (!vis(P0, 0.3) || !vis(P1, 0.5)) return;
    // forearm / shin may be out of the photo: extend the upper bone instead
    const P2e = vis(P2, 0.4) ? P2 : { x: P1.x + (P1.x - P0.x), y: P1.y + (P1.y - P0.y), v: 1 };
    const d1 = sub(P1, P0), d2 = sub(P2e, P1);
    const L1 = Math.max(1e-6, dot(d1, d1)), L2 = Math.max(1e-6, dot(d2, d2));
    // Short sleeves: no fabric along the forearm, so nothing past the elbow should follow it
    // (otherwise a hem next to a hanging hand gets dragged when the forearm moves).
    let short = false;
    if (isArm && alphaAt) {
      let cov = 0;
      for (const t of [0.3, 0.45, 0.6, 0.75, 0.9]) cov += alphaAt(P1.x + d2.x * t, P1.y + d2.y * t) / 5;
      short = cov < 0.4;
    }
    // which side of the torso the arm lives on (normal pointing away from the centre)
    const sideA = isArm ? (ci === 0 ? A : B) : null, sideB = isArm ? (ci === 0 ? D : C) : null;
    let nrm: V2 = { x: 0, y: 0 };
    if (sideA && sideB) {
      const s = sub(sideB, sideA);
      nrm = { x: -s.y, y: s.x };
      const l = len(nrm) || 1;
      nrm = { x: nrm.x / l, y: nrm.y / l };
      if (dot(nrm, sub(centre, sideA)) > 0) nrm = { x: -nrm.x, y: -nrm.y };
    }
    chains[ci] = pts.map((p) => {
      const du = segDist(p, P0, P1), dl = segDist(p, P1, P2e);
      let w: number;
      if (isArm) {
        const outside = dot(sub(p, sideA!), nrm);
        // only the sleeve itself: clearly outside the torso and close to the arm bones,
        // so a hem next to a hanging hand isn't dragged along when the arm moves
        w = smooth(-0.02 * W, 0.12 * W, outside) * (1 - smooth(0.2 * W, 0.38 * W, Math.min(du, dl)));
      } else {
        const depth = dot(sub(p, hipMid), axisN);
        w = smooth(0.02 * T, 0.38 * T, depth);
        if (legMode === "split") {
          // left leg (ci 2) owns the left-hip side of the crotch line, right leg the other
          const lat = dot(sub(p, hipMid), hipAxis) / Math.max(1e-6, dot(hipAxis, hipAxis)); // -0.5 at left hip, +0.5 at right hip
          w *= ci === 2 ? 1 - smooth(-0.08, 0.08, lat) : smooth(-0.08, 0.08, lat);
        } else w *= 0.5; // skirt: average both legs
      }
      const a2 = du * du, b2 = dl * dl;
      const aShare = b2 / Math.max(1e-6, a2 + b2);
      const r1 = sub(p, P0), r2 = sub(p, P1);
      if (short) w *= 1 - smooth(-0.15, 0.1, dot(r2, d2) / L2);
      return { w, a: aShare, up: [dot(r1, d1) / L1, cross(d1, r1) / L1], lo: [dot(r2, d2) / L2, cross(d2, r2) / L2] };
    });
  });

  const idx: number[] = [];
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < cols - 1; i++) {
      const k = j * cols + i;
      idx.push(k, k + 1, k + cols, k + 1, k + cols + 1, k + cols);
    }
  return { cols, rows, uv, indices: new Uint16Array(idx), tuv, chains, legMode, enable: [0, 0, 0, 0] };
}

/** Deforms the mesh to the target landmarks. Writes x,y per vertex (target pixel space) into `out`. Returns false if the torso isn't visible. */
export function deformRig(rig: Rig, dst: LM[], out: Float32Array): boolean {
  const A = dst[L.ls], B = dst[L.rs], C = dst[L.rh], D = dst[L.lh];
  if (!vis(A, 0.5) || !vis(B, 0.5) || !C || !D) return false;
  const n = rig.cols * rig.rows;
  // per chain target bones (or disabled)
  const tb = CHAINS.map(([a, b, c], ci) => {
    const on = !!rig.chains[ci] && vis(dst[a], 0.3) && vis(dst[b], 0.5);
    rig.enable[ci] += ((on ? 1 : 0) - rig.enable[ci]) * 0.25;
    if (!on && rig.enable[ci] < 0.02) return null;
    const P0 = dst[a], P1 = dst[b];
    if (!P0 || !P1) return null;
    const P2 = vis(dst[c], 0.4) ? dst[c] : { x: P1.x + (P1.x - P0.x), y: P1.y + (P1.y - P0.y), v: 1 };
    return { P0, P1, d1: sub(P1, P0), d2: sub(P2, P1) };
  });
  for (let k = 0; k < n; k++) {
    const t = bilinear(A, B, C, D, rig.tuv[k * 2], rig.tuv[k * 2 + 1]);
    let x = t.x, y = t.y;
    let wsum = 0, cx = 0, cy = 0;
    for (let ci = 0; ci < 4; ci++) {
      const cv = rig.chains[ci]?.[k];
      const b = tb[ci];
      if (!cv || !b || cv.w < 1e-3) continue;
      const w = cv.w * rig.enable[ci];
      const ux = b.P0.x + cv.up[0] * b.d1.x - cv.up[1] * b.d1.y;
      const uy = b.P0.y + cv.up[0] * b.d1.y + cv.up[1] * b.d1.x;
      const lx = b.P1.x + cv.lo[0] * b.d2.x - cv.lo[1] * b.d2.y;
      const ly = b.P1.y + cv.lo[0] * b.d2.y + cv.lo[1] * b.d2.x;
      cx += w * (cv.a * ux + (1 - cv.a) * lx);
      cy += w * (cv.a * uy + (1 - cv.a) * ly);
      wsum += w;
    }
    if (wsum > 0) {
      const m = Math.min(1, wsum);
      x = x * (1 - m) + (cx / wsum) * m;
      y = y * (1 - m) + (cy / wsum) * m;
    }
    out[k * 2] = x;
    out[k * 2 + 1] = y;
  }
  return true;
}

/** One-Euro filter for landmarks (normalised 0..1 coords): low jitter when still, low lag when moving. */
export class LandmarkFilter {
  private x: Float32Array | null = null;
  private dx: Float32Array | null = null;
  private t = 0;
  constructor(private minCutoff = 1.4, private beta = 6, private dCutoff = 1) {}
  reset() {
    this.x = this.dx = null;
  }
  filter(pts: LM[], tMs: number): LM[] {
    const n = pts.length * 2;
    if (!this.x || this.x.length !== n) {
      this.x = new Float32Array(n);
      this.dx = new Float32Array(n);
      pts.forEach((p, i) => ((this.x![i * 2] = p.x), (this.x![i * 2 + 1] = p.y)));
      this.t = tMs;
      return pts;
    }
    const dt = Math.max(1e-3, (tMs - this.t) / 1000);
    this.t = tMs;
    const alpha = (cut: number) => 1 / (1 + 1 / (2 * Math.PI * cut * dt));
    const ad = alpha(this.dCutoff);
    return pts.map((p, i) => {
      const o = { ...p };
      (["x", "y"] as const).forEach((key, c) => {
        const j = i * 2 + c;
        const raw = p[key];
        const d = (raw - this.x![j]) / dt;
        this.dx![j] += ad * (d - this.dx![j]);
        const a = alpha(this.minCutoff + this.beta * Math.abs(this.dx![j]));
        this.x![j] += a * (raw - this.x![j]);
        o[key] = this.x![j];
      });
      return o;
    });
  }
}
