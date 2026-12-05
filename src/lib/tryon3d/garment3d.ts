"use client";
/**
 * 3D try-on prototype: a thobe / abaya built as a real 3D mesh and driven by MediaPipe's 3D pose.
 *
 * Unlike the 2D path (a product photo warped onto the body), the garment here has depth, so it
 * turns with the shopper, is lit by the scene, sleeves bend at the elbow in 3D and the hem swings.
 * The garment is procedural (rings around the body), so no 3D artist file is needed for the demo;
 * a production version would load each product's .glb made in CLO3D / Marvelous Designer instead.
 *
 * Coordinates: x/y are video pixels (y flipped for three.js), z comes from MediaPipe world
 * landmarks scaled to pixels, so the mesh lines up with the person in the video.
 */
import * as THREE from "three";

export type Style3D = "thobe" | "abaya";
export interface Look { style: Style3D; color: string; trim: string }
interface P2 { x: number; y: number; visibility?: number }
interface P3 { x: number; y: number; z: number }

type V = THREE.Vector3;
const v3 = () => new THREE.Vector3();
const NS = 40; // segments around the body
const NL = 10; // rings from hips to hem
const SR = 9; // rings along each sleeve
// texture v for the upper rings: collar top, collar base, shoulder slope, shoulder, chest, waist, hips
const UPPER_V = [0, 0.03, 0.05, 0.075, 0.17, 0.28, 0.38];
const ROWS = UPPER_V.length + NL;

function grid(rows: number, cols: number, vOf: (i: number) => number) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(rows * (cols + 1) * 3);
  const uv = new Float32Array(rows * (cols + 1) * 2);
  const idx: number[] = [];
  for (let i = 0; i < rows; i++)
    for (let j = 0; j <= cols; j++) {
      const k = i * (cols + 1) + j;
      uv[k * 2] = j / cols;
      uv[k * 2 + 1] = 1 - vOf(i);
      if (i < rows - 1 && j < cols) {
        const a = k, b = k + 1, c = k + cols + 1, d = k + cols + 2;
        idx.push(a, c, b, b, c, d);
      }
    }
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Write one ring (ellipse around `c`; X = sideways, Y = forward) into row `row` of a grid. */
function ring(pos: Float32Array, row: number, c: V, X: V, Y: V, a: number, b: number) {
  for (let j = 0; j <= NS; j++) {
    const t = -Math.PI + (2 * Math.PI * j) / NS; // t = 0 is the front
    const s = Math.sin(t) * a, k = Math.cos(t) * b;
    const o = (row * (NS + 1) + j) * 3;
    pos[o] = c.x + X.x * s + Y.x * k;
    pos[o + 1] = c.y + X.y * s + Y.y * k;
    pos[o + 2] = c.z + X.z * s + Y.z * k;
  }
}

/** Texture coordinates for one ring: the ring seen from the front, mapped into the product photo. */
function ringUV(uv: Float32Array, row: number, c: THREE.Vector2, side: THREE.Vector2, half: number, W: number, H: number, maxY = H) {
  for (let j = 0; j <= NS; j++) {
    const s = Math.sin(-Math.PI + (2 * Math.PI * j) / NS) * half;
    const o = (row * (NS + 1) + j) * 2;
    uv[o] = (c.x + side.x * s) / W;
    // below where the photo's garment ends, keep sampling its last rows so the hem isn't cut off
    uv[o + 1] = 1 - Math.min(c.y + side.y * s, maxY) / H;
  }
}

const v2 = (p: { x: number; y: number }) => new THREE.Vector2(p.x, p.y);
const flat = (p: THREE.Vector2) => new THREE.Vector3(p.x, p.y, 0);

/** The real garment: the product-photo cut-out and the body landmarks of the model wearing it. */
interface Photo { W: number; H: number; lm: { x: number; y: number; v: number }[]; maxY: number }

/**
 * Make a product-photo cut-out solid enough to wrap a 3D body:
 *  - fill holes inside the garment row by row (hands, bag straps, a stray background gap),
 *  - find where the garment ends (photos are often cropped above the hem),
 *  - cut a plain fabric swatch from the chest/side, used for the sleeves. The photo's own
 *    sleeves follow the model's arm pose (folded, holding things) and look broken on yours.
 */
function solidify(src: HTMLCanvasElement, lm: { x: number; y: number; v: number }[]) {
  const W = src.width, H = src.height;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, W, H);
  const d = img.data;
  const rowCount = new Int32Array(H);
  for (let y = 0; y < H; y++) {
    let first = -1, last = -1;
    for (let x = 0; x < W; x++) {
      if (d[(y * W + x) * 4 + 3] > 128) {
        if (first < 0) first = x;
        last = x;
        rowCount[y]++;
      }
    }
    if (first < 0 || last - first < 3) continue;
    // interpolate across transparent runs between the garment's outer edges
    let x = first;
    while (x <= last) {
      if (d[(y * W + x) * 4 + 3] > 128) {
        x++;
        continue;
      }
      const a = x - 1;
      let b = x;
      while (b <= last && d[(y * W + b) * 4 + 3] <= 128) b++;
      const ia = (y * W + a) * 4, ib = (y * W + b) * 4;
      for (let k = x; k < b; k++) {
        const t = (k - a) / (b - a), o = (y * W + k) * 4;
        for (let ch = 0; ch < 3; ch++) d[o + ch] = d[ia + ch] * (1 - t) + d[ib + ch] * t;
        d[o + 3] = 255;
      }
      x = b;
    }
  }
  g.putImageData(img, 0, 0);
  const peak = Math.max(...rowCount);
  let maxY = H - 1;
  while (maxY > 0 && rowCount[maxY] < peak * 0.25) maxY--;

  // sleeve fabric: between the side seam and the placket, chest to waist
  const shW = Math.abs(lm[11].x - lm[12].x), shY = (lm[11].y + lm[12].y) / 2, T = (lm[23].y + lm[24].y) / 2 - shY;
  const x0 = Math.min(lm[11].x, lm[12].x) + shW * 0.08;
  const sw = document.createElement("canvas");
  sw.width = 128;
  sw.height = 256;
  sw.getContext("2d")!.drawImage(c, x0, shY + T * 0.3, Math.max(4, shW * 0.22), Math.max(4, T * 0.35), 0, 0, 128, 256);
  return { body: c, swatch: sw, maxY };
}

/** Point at fraction t along a polyline, plus its direction. */
function along(pts: V[], t: number): [V, V] {
  const lens = pts.slice(1).map((p, i) => p.distanceTo(pts[i]));
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  let d = t * total;
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const f = lens[i] ? Math.min(1, d / lens[i]) : 0;
      return [pts[i].clone().lerp(pts[i + 1], f), pts[i + 1].clone().sub(pts[i]).normalize()];
    }
    d -= lens[i];
  }
  return [pts[0].clone(), v3().set(0, -1, 0)];
}

const shade = (hex: string, k: number) => {
  const c = new THREE.Color(hex);
  return `#${c.multiplyScalar(k).getHexString()}`;
};

/** Fabric texture: base colour, weave, soft folds, and the style's details (placket, trims). */
function fabric(look: Look, part: "body" | "sleeve") {
  const W = part === "body" ? 1024 : 256, H = part === "body" ? 1024 : 512;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  g.fillStyle = look.color;
  g.fillRect(0, 0, W, H);
  // weave
  for (let i = 0; i < W * H * 0.012; i++) {
    g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)";
    g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 1);
  }
  // folds: soft vertical shading, stronger towards the hem
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * W, w = 8 + Math.random() * 30, top = part === "body" ? H * 0.35 : 0;
    const gr = g.createLinearGradient(0, top, 0, H);
    gr.addColorStop(0, "rgba(0,0,0,0)");
    gr.addColorStop(1, `rgba(0,0,0,${0.05 + Math.random() * 0.08})`);
    g.fillStyle = gr;
    g.fillRect(x, top, w, H - top);
  }
  const u = (x: number) => x * W, v = (y: number) => y * H;
  if (look.style === "thobe" && part === "body") {
    g.strokeStyle = shade(look.color, 0.82);
    g.lineWidth = 2;
    g.strokeRect(u(0.488), v(0.035), u(0.024), v(0.21)); // placket
    g.fillStyle = shade(look.color, 0.75);
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.arc(u(0.5), v(0.06 + k * 0.045), 4, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeRect(u(0.6), v(0.13), u(0.06), v(0.055)); // chest pocket
    g.fillStyle = shade(look.color, 0.9);
    g.fillRect(0, v(0.028), W, v(0.006)); // collar seam
  }
  if (look.style === "abaya") {
    g.fillStyle = look.trim;
    if (part === "body") {
      g.fillRect(u(0.488), 0, u(0.008), H); // front opening trims
      g.fillRect(u(0.504), 0, u(0.008), H);
      g.fillRect(0, v(0.975), W, v(0.012)); // hem border
      g.fillRect(0, v(0.045), W, v(0.006)); // neckline
      for (let y = 0.08; y < 0.95; y += 0.03) {
        g.beginPath(); // small studs along the opening
        g.arc(u(0.481), v(y), 2.5, 0, Math.PI * 2);
        g.arc(u(0.519), v(y), 2.5, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      g.fillRect(0, v(0.86), W, v(0.025)); // cuff bands
      g.fillRect(0, v(0.92), W, v(0.012));
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export class Garment3D {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(0, 1, 0, -1, -10000, 10000);
  private body: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  private sleeves: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>[];
  private occluders: THREE.Mesh[];
  private hemi = new THREE.HemisphereLight(0xffffff, 0x9a8a76, 1.3);
  private key = new THREE.DirectionalLight(0xffffff, 1.6);
  private smooth: V[] | null = null;
  private swing: { p: V; v: V }[] = [];
  private look: Look = { style: "thobe", color: "#f4f2ec", trim: "#c9a24a" };
  private photo: Photo | null = null;
  /** Size fit: extra length (torso lengths, + = longer) and width multiplier. */
  private fit = { length: 0, width: 1 };
  /** Shoulder-joint breadth ÷ body height, measured from the pose (smoothed); null until seen. */
  ratio: number | null = null;

  setFit(fit: { length: number; width: number }) {
    this.fit = fit;
  }
  private gridUV: Float32Array[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.35;
    this.key.position.set(-0.4, 0.8, 1);
    this.scene.add(this.hemi, this.key, new THREE.AmbientLight(0xffffff, 0.25));
    const mat = () => new THREE.MeshPhysicalMaterial({ roughness: 0.82, sheen: 0.6, sheenRoughness: 0.7, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide });
    this.body = new THREE.Mesh(grid(ROWS, NS, (i) => (i < UPPER_V.length ? UPPER_V[i] : 0.38 + (0.62 * (i - UPPER_V.length + 1)) / NL)), mat());
    this.sleeves = [0, 1].map(() => new THREE.Mesh(grid(SR, NS, (i) => i / (SR - 1)), mat()));
    // invisible shapes at the hands and head: they write depth only, so the real hands/face
    // from the video stay in front of the garment
    const occ = new THREE.MeshBasicMaterial({ colorWrite: false });
    this.occluders = [0, 1, 2].map(() => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), occ);
      m.renderOrder = -1;
      return m;
    });
    this.scene.add(this.body, ...this.sleeves, ...this.occluders);
    this.gridUV = [this.body, ...this.sleeves].map((m) => (m.geometry.attributes.uv.array as Float32Array).slice());
    this.setLook(this.look);
    this.setVisible(false);
  }

  /**
   * Dress the 3D body in a real product: `canvas` is the garment cut out of the product photo
   * (transparent around it) and `lm` the pose of the model in that photo, in canvas pixels.
   * The photo becomes the fabric and its outline becomes the garment's silhouette.
   */
  setGarment(canvas: HTMLCanvasElement, lm: { x: number; y: number; v: number }[], style: Style3D) {
    this.look = { ...this.look, style };
    const solid = solidify(canvas, lm);
    this.photo = { W: canvas.width, H: canvas.height, lm, maxY: solid.maxY };
    const tex = (c: HTMLCanvasElement) => {
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    };
    const set = (m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>, t: THREE.Texture, alphaTest: number) => {
      m.material.map?.dispose();
      m.material.map = t;
      m.material.alphaTest = alphaTest;
      m.material.sheen = 0.15;
      m.material.roughness = 0.92;
      m.material.needsUpdate = true;
    };
    set(this.body, tex(solid.body), 0.45); // the photo's outline cuts the mesh: the real garment shape
    // sleeves: plain fabric from the garment itself, wrapped with the regular grid UVs
    this.sleeves.forEach((m, i) => {
      (m.geometry.attributes.uv.array as Float32Array).set(this.gridUV[i + 1]);
      m.geometry.attributes.uv.needsUpdate = true;
      set(m, tex(solid.swatch), 0);
      m.material.side = THREE.FrontSide; // no pale inner lining showing at the cuff
    });
  }

  setLook(look: Look) {
    this.look = look;
    this.photo = null;
    [this.body, ...this.sleeves].forEach((m, i) => {
      (m.geometry.attributes.uv.array as Float32Array).set(this.gridUV[i]);
      m.geometry.attributes.uv.needsUpdate = true;
      m.material.alphaTest = 0;
    });
    const swap = (m: THREE.MeshPhysicalMaterial, t: THREE.Texture) => {
      m.map?.dispose();
      m.map = t;
      m.sheen = look.style === "abaya" ? 0.9 : 0.5;
      m.roughness = look.style === "abaya" ? 0.7 : 0.85;
      m.needsUpdate = true;
    };
    swap(this.body.material, fabric(look, "body"));
    this.sleeves.forEach((s) => swap(s.material, fabric(look, "sleeve")));
  }

  resize(W: number, H: number) {
    this.renderer.setSize(W, H, false);
    Object.assign(this.camera, { left: 0, right: W, top: 0, bottom: -H });
    this.camera.updateProjectionMatrix();
  }

  /** Match the garment's brightness to the room (average luminance of the video, 0–1). */
  setRoomLight(lum: number) {
    const k = Math.min(1.35, Math.max(0.55, lum / 0.45));
    this.hemi.intensity = 1.3 * k;
    this.key.intensity = 1.6 * k;
  }

  private setVisible(on: boolean) {
    [this.body, ...this.sleeves].forEach((m) => (m.visible = on));
  }

  /**
   * Fit the garment to a pose. `lm` = normalised image landmarks, `world` = MediaPipe world
   * landmarks (metres). `still` skips smoothing/swing (single photos).
   */
  update(lm: P2[] | undefined, world: P3[] | undefined, W: number, H: number, still = false): boolean {
    const vis = (i: number) => lm?.[i]?.visibility ?? 0;
    if (!lm || !world || vis(11) < 0.5 || vis(12) < 0.5) {
      this.setVisible(false);
      this.smooth = null;
      return false;
    }
    // ---- 3D points in pixel space
    const w = (i: number) => new THREE.Vector3(world[i].x, world[i].y, world[i].z);
    const wTorso = w(11).add(w(12)).multiplyScalar(0.5).distanceTo(w(23).add(w(24)).multiplyScalar(0.5)) || 0.5;
    const px = (i: number) => new THREE.Vector2(lm[i].x * W, lm[i].y * H);
    const pTorso = px(11).add(px(12)).multiplyScalar(0.5).distanceTo(px(23).add(px(24)).multiplyScalar(0.5));
    const s = pTorso / wTorso;
    // proportions for size advice: shoulder breadth relative to height (scale-free, so the
    // camera can measure it; the shopper's height gives it a size in cm)
    {
      const wAnkle = w(27).add(w(28)).multiplyScalar(0.5);
      const height = vis(27) > 0.5 && vis(28) > 0.5 ? w(0).distanceTo(wAnkle) / 0.88 : wTorso / 0.3;
      const r = w(11).distanceTo(w(12)) / height;
      this.ratio = this.ratio === null || still ? r : this.ratio * 0.95 + r * 0.05;
    }
    const raw = lm.map((p, i) => new THREE.Vector3(p.x * W, -p.y * H, -world[i].z * s));
    if (!this.smooth || still) this.smooth = raw;
    else
      this.smooth = this.smooth.map((o, i) => {
        const d = o.distanceTo(raw[i]) / Math.max(1, pTorso);
        return o.lerp(raw[i], Math.min(0.9, Math.max(0.3, d * 6)));
      });
    const P = this.smooth;

    const shM = P[11].clone().add(P[12]).multiplyScalar(0.5);
    const hipM = P[23].clone().add(P[24]).multiplyScalar(0.5);
    const T = shM.distanceTo(hipM);
    const S = P[11].distanceTo(P[12]);
    const U = shM.clone().sub(hipM).normalize();
    const frame = (side: V, up: V): [V, V] => {
      const X = side.clone().sub(up.clone().multiplyScalar(side.dot(up))).normalize();
      return [X, X.clone().cross(up).normalize()];
    };
    const [R, F] = frame(P[11].clone().sub(P[12]), U);
    const abaya = this.look.style === "abaya";

    // ---- the same body frame in the product photo (2D, y down)
    const ph = this.photo;
    let pf: { sh: THREE.Vector2; up: THREE.Vector2; side: THREE.Vector2; hipSide: THREE.Vector2; T: number; kx: number; legs: V[][]; arm: (n: number) => V[] } | null = null;
    if (ph) {
      const q = (i: number) => v2(ph.lm[i]);
      const pv = (i: number) => ph.lm[i].v;
      const sh = q(11).add(q(12)).multiplyScalar(0.5), hip = q(23).add(q(24)).multiplyScalar(0.5);
      const Tp = sh.distanceTo(hip) || 1;
      const up = sh.clone().sub(hip).normalize();
      const down = up.clone().negate();
      const pLeg = (h: number, k: number, a: number) => {
        const knee = pv(k) > 0.5 ? q(k) : q(h).add(down.clone().multiplyScalar(0.9 * Tp));
        const ankle = pv(a) > 0.5 ? q(a) : knee.clone().add(down.clone().multiplyScalar(0.9 * Tp));
        return [q(h), knee, ankle.add(down.clone().multiplyScalar(abaya ? 0.1 * Tp : 0.04 * Tp))].map(flat); // the garment as photographed
      };
      pf = {
        sh, up, T: Tp,
        side: q(11).sub(q(12)).normalize(),
        hipSide: q(23).sub(q(24)).normalize(),
        kx: q(11).distanceTo(q(12)) / Math.max(1, S),
        legs: [pLeg(23, 25, 27), pLeg(24, 26, 28)],
        arm: (n) => {
          const [s0, e0, w0] = n === 0 ? [11, 13, 15] : [12, 14, 16];
          const elbow = pv(e0) > 0.3 ? q(e0) : q(s0).add(down.clone().multiplyScalar(0.55 * Tp));
          const wrist = pv(w0) > 0.3 ? q(w0) : elbow.clone().add(down.clone().multiplyScalar(0.5 * Tp));
          const end = wrist.clone().add(wrist.clone().sub(elbow).setLength(abaya ? 0.06 * Tp : 0.01 * Tp));
          return [flat(q(s0).lerp(sh, 0.12).add(down.clone().multiplyScalar(0.03 * Tp))), flat(elbow), flat(end)];
        },
      };
    }
    const bodyUV = this.body.geometry.attributes.uv.array as Float32Array;

    // ---- body: upper rings
    const pos = this.body.geometry.attributes.position.array as Float32Array;
    const at = (d: number) => shM.clone().add(U.clone().multiplyScalar(d * T));
    const hipA = Math.max(0.56 * S, P[23].distanceTo(P[24]) / 2 + 0.2 * S);
    const D = [0.11, 0.06, 0.025, -0.02, -0.3, -0.65, -1];
    const upper: [V, number, number][] = [
      [at(D[0]), 0.19 * S, 0.17 * S],
      [at(D[1]), 0.24 * S, 0.2 * S],
      [at(D[2]), 0.44 * S, 0.25 * S],
      [at(D[3]), 0.57 * S, 0.29 * S],
      [at(D[4]), 0.58 * S, 0.34 * S],
      [at(D[5]), 0.55 * S, 0.32 * S],
      [hipM.clone(), hipA, 0.34 * S],
    ];
    const fw = this.fit.width;
    upper.forEach(([c, a, b], i) => {
      const k = i >= 2 ? fw : 1; // the collar keeps its size
      ring(pos, i, c, R, F, a * k, b * k);
      if (pf && ph) ringUV(bodyUV, i, pf.sh.clone().add(pf.up.clone().multiplyScalar(D[i] * pf.T)), i === 6 ? pf.hipSide : pf.side, a * pf.kx, ph.W, ph.H, ph.maxY);
    });

    // ---- body: hips to hem, following the legs, with a lagging (swinging) hem
    const leg = (h: number, k: number, a: number) => {
      const hip = P[h], fallbackKnee = hip.clone().sub(U.clone().multiplyScalar(0.9 * T));
      const knee = vis(k) > 0.5 ? P[k] : fallbackKnee;
      const ankle = vis(a) > 0.5 ? P[a] : knee.clone().sub(U.clone().multiplyScalar(0.9 * T));
      return [hip, knee, ankle.clone().sub(U.clone().multiplyScalar((abaya ? 0.1 : 0.04) * T + this.fit.length * T))];
    };
    const lLeg = leg(23, 25, 27), rLeg = leg(24, 26, 28);
    const mid = lLeg.map((p, i) => p.clone().add(rLeg[i]).multiplyScalar(0.5));
    const [Rh] = frame(P[23].clone().sub(P[24]), U);
    const hemA = (abaya ? 0.82 : 0.64) * S, hemB = (abaya ? 0.5 : 0.4) * S;
    if (this.swing.length !== NL || still) this.swing = Array.from({ length: NL }, () => ({ p: v3(), v: v3() }));
    for (let k = 1; k <= NL; k++) {
      const t = k / NL;
      const [target, dir] = along(mid, t);
      const st = this.swing[k - 1];
      if (still || st.p.lengthSq() === 0) st.p.copy(target);
      else {
        // spring towards the body: the further down, the looser, so the hem trails movement
        const stiff = 0.55 - 0.38 * t;
        st.v.multiplyScalar(0.72).add(target.clone().sub(st.p).multiplyScalar(stiff));
        st.p.add(st.v);
        const off = st.p.clone().sub(target);
        if (off.length() > 0.35 * T) st.p.copy(target).add(off.setLength(0.35 * T));
      }
      const up = dir.clone().negate();
      const [X, Y] = frame(Rh.clone().lerp(R, 0.3), up);
      const spread = along(lLeg, t)[0].distanceTo(along(rLeg, t)[0]) / 2 + 0.16 * S;
      const a = Math.max(hipA + (hemA - hipA) * Math.pow(t, 1.15), spread);
      const b = 0.34 * S + (hemB - 0.34 * S) * t;
      ring(pos, UPPER_V.length + k - 1, st.p, X, Y, a * fw, b * fw);
      if (pf && ph) {
        const pm = along(pf.legs[0], t)[0].add(along(pf.legs[1], t)[0]).multiplyScalar(0.5);
        ringUV(bodyUV, UPPER_V.length + k - 1, new THREE.Vector2(pm.x, pm.y), pf.hipSide.clone().lerp(pf.side, 0.3).normalize(), a * pf.kx, ph.W, ph.H, ph.maxY);
      }
    }
    if (pf) this.body.geometry.attributes.uv.needsUpdate = true;
    this.body.geometry.attributes.position.needsUpdate = true;
    this.body.geometry.computeVertexNormals();
    this.body.geometry.computeBoundingSphere();

    // ---- sleeves: shoulder → elbow → wrist, flaring for the abaya
    const radii = abaya ? [0.17, 0.21, 0.32] : [0.16, 0.15, 0.125];
    [[11, 13, 15], [12, 14, 16]].forEach(([sh, el, wr], n) => {
      const g = this.sleeves[n].geometry;
      const sp = g.attributes.position.array as Float32Array;
      const start = P[sh].clone().lerp(shM, 0.2).sub(U.clone().multiplyScalar(0.07 * T)); // tucked under the shoulder seam
      const elbow = vis(el) > 0.3 ? P[el] : P[sh].clone().sub(U.clone().multiplyScalar(0.55 * T));
      const wrist = vis(wr) > 0.3 ? P[wr] : elbow.clone().sub(U.clone().multiplyScalar(0.5 * T));
      const end = wrist.clone().add(wrist.clone().sub(elbow).setLength(Math.max(0.005 * T, (abaya ? 0.06 : 0.01) * T + this.fit.length * 0.35 * T)));
      // a smooth curve through shoulder, elbow and wrist, so the sleeve bends like fabric
      const curve = new THREE.CatmullRomCurve3([start, elbow, end], false, "centripetal");
      const tEl = start.distanceTo(elbow) / (start.distanceTo(elbow) + elbow.distanceTo(end));
      for (let i = 0; i < SR; i++) {
        const t = i / (SR - 1);
        const c = curve.getPointAt(t), d = curve.getTangentAt(t);
        const r = (t < tEl ? radii[0] + (radii[1] - radii[0]) * (t / tEl) : radii[1] + (radii[2] - radii[1]) * ((t - tEl) / (1 - tEl))) * S;
        let X = d.clone().cross(F);
        if (X.lengthSq() < 1e-6) X = d.clone().cross(U);
        X.normalize();
        ring(sp, i, c, X, X.clone().cross(d).normalize(), r * fw, r * fw);
      }
      g.attributes.position.needsUpdate = true;
      g.computeVertexNormals();
      g.computeBoundingSphere();
    });

    // ---- occluders: both hands and the head
    const hand = (ids: number[]) => ids.reduce((a, i) => a.add(P[i]), v3()).multiplyScalar(1 / ids.length);
    const place = (m: THREE.Mesh, c: V, r: number, on: boolean) => {
      m.position.copy(c);
      m.scale.setScalar(r);
      m.visible = on;
    };
    // only for hands we can really see, held in front of the body (otherwise they punch holes)
    const torsoZ = (shM.z + hipM.z) / 2;
    const handOn = (w: number, f: number, c: V) => vis(w) > 0.8 && vis(f) > 0.7 && c.z > torsoZ + 0.12 * S;
    const lh = hand([15, 17, 19, 21]), rh = hand([16, 18, 20, 22]);
    place(this.occluders[0], lh, 0.13 * S, handOn(15, 19, lh));
    place(this.occluders[1], rh, 0.13 * S, handOn(16, 20, rh));
    place(this.occluders[2], P[7].clone().add(P[8]).multiplyScalar(0.5).add(F.clone().multiplyScalar(0.05 * S)), 0.32 * S, vis(7) > 0.3 || vis(8) > 0.3);
    this.setVisible(true);
    return true;
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    [this.body, ...this.sleeves].forEach((m) => {
      m.geometry.dispose();
      m.material.map?.dispose();
      m.material.dispose();
    });
    this.occluders.forEach((m) => m.geometry.dispose());
    this.renderer.dispose();
  }
}
