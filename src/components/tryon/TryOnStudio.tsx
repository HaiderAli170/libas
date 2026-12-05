"use client";
/**
 * Virtual try-on (real-time, on-device).
 *
 * 1. The garment is cut out of the real product photo (pose + clothes segmentation), see lib/tryon/garment-asset.
 * 2. Each camera frame, MediaPipe Pose tracks the shopper; a skinned mesh bends the garment to their
 *    torso, arms and legs (lib/tryon/rig).
 * 3. WebGL composites it with the shopper's hair, face and hands in front and the room's lighting on the
 *    fabric (lib/tryon/renderer + occlusion).
 * Frames never leave the device.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Download, ImageUp, Loader2, Move, RefreshCw, ShieldCheck, ShoppingBag, SlidersHorizontal, Sparkles } from "lucide-react";
import { useStore, useUI } from "@/lib/store";
import type { Product } from "@/lib/types";
import { cn, money } from "@/lib/utils";
import { GarmentImage } from "@/components/ui/GarmentImage";
import { imagePose, imageSegmenter, videoPose, videoSegmenter } from "@/lib/tryon/vision";
import { prepareGarment, type GarmentAsset } from "@/lib/tryon/garment-asset";
import { buildRig, deformRig, LandmarkFilter, type LM, type Rig } from "@/lib/tryon/rig";
import { TryOnRenderer } from "@/lib/tryon/renderer";
import { buildOcclusion } from "@/lib/tryon/occlusion";

type Mode = "idle" | "loading" | "camera" | "photo" | "error";
type Garment = { asset: GarmentAsset; rig: Rig; pos: Float32Array; uploaded?: TryOnRenderer };

export function TryOnStudio({ product, color, onColor, onProduct, picker }: { product: Product; color: string; onColor: (c: string) => void; onProduct?: (p: Product) => void; picker?: Product[] }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<TryOnRenderer | null>(null);
  const garmentRef = useRef<Garment | null>(null);
  const photoRef = useRef<{ img: HTMLImageElement; lm?: LM[] } | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);
  const filter = useRef(new LandmarkFilter());
  const occPrev = useRef<{ data: Uint8Array; w: number; h: number } | null>(null);
  const lastTs = useRef(0);
  const frame = useRef(0);
  const trackingRef = useRef<"none" | "found" | "lost">("none");
  const manual = useRef({ x: 0.5, y: 0.24, drag: false, ox: 0, oy: 0 });
  const [mode, setMode] = useState<Mode>("idle");
  const [error, setError] = useState("");
  const [tracking, setTracking] = useState<"none" | "found" | "lost">("none");
  const garmentKey = `${product.id}|${color}`;
  const [garmentReady, setGarmentReady] = useState<{ key: string; source: "photo" | "art" } | null>(null);
  const garmentState = garmentReady?.key === garmentKey ? garmentReady.source : "preparing";
  const [fit, setFit] = useState(1);
  const [lift, setLift] = useState(0);
  const [opacity, setOpacity] = useState(1);
  const [shade, setShade] = useState(0.45);
  const [manualMode, setManualMode] = useState(false);
  const [showAdjust, setShowAdjust] = useState(false);
  const [size, setSize] = useState(product.sizes.find((s) => product.stock[s] > 0) ?? product.sizes[0]);
  const addToCart = useStore((s) => s.addToCart);
  const ui = useUI();
  const params = useRef({ fit, lift, opacity, shade, manualMode });
  useEffect(() => {
    params.current = { fit, lift, opacity, shade, manualMode };
  }, [fit, lift, opacity, shade, manualMode]);
  const [prevPid, setPrevPid] = useState(product.id);
  if (prevPid !== product.id) {
    setPrevPid(product.id);
    setSize(product.sizes.find((s) => product.stock[s] > 0) ?? product.sizes[0]);
  }

  const setTrack = (t: "none" | "found" | "lost") => {
    if (trackingRef.current !== t) {
      trackingRef.current = t;
      setTracking(t);
    }
  };

  // ---- build the garment (real photo cut-out, or drawn fallback) whenever product/colour changes
  useEffect(() => {
    let alive = true;
    const key = `${product.id}|${color}`;
    prepareGarment(product, color)
      .then((asset) => {
        if (!alive) return;
        const cw = asset.canvas.width, ch = asset.canvas.height;
        const px = asset.canvas.getContext("2d")!.getImageData(0, 0, cw, ch).data;
        const alphaAt = (x: number, y: number) => (x < 0 || y < 0 || x >= cw || y >= ch ? 0 : px[(Math.floor(y) * cw + Math.floor(x)) * 4 + 3] / 255);
        const rig = buildRig(asset.landmarks, cw, ch, asset.legMode, alphaAt);
        rig.enable = [1, 1, 1, 1];
        garmentRef.current = { asset, rig, pos: new Float32Array(rig.cols * rig.rows * 2) };
        setGarmentReady({ key, source: asset.source });
      })
      .catch(() => alive && setGarmentReady({ key, source: "art" }));
    return () => {
      alive = false;
    };
  }, [product, color]);

  const ensureRenderer = () => {
    if (!rendererRef.current && canvasRef.current) rendererRef.current = new TryOnRenderer(canvasRef.current);
    return rendererRef.current!;
  };

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);
  useEffect(
    () => () => {
      stop();
      rendererRef.current?.dispose();
      rendererRef.current = null;
    },
    [stop],
  );

  /** Shopper landmarks (source pixels) -> garment mesh positions, then draw. */
  const compose = useCallback((r: TryOnRenderer, W: number, H: number, mirror: boolean, lm: LM[] | undefined) => {
    const g = garmentRef.current;
    const { fit, lift, opacity, shade, manualMode } = params.current;
    let torso: [number, number] = [0.5, 0.45];
    if (!g) return r.draw(null, { mirror, opacity, shade, torso });
    if (g.uploaded !== r) {
      r.setGarment(g.asset.canvas, g.rig.uv, g.rig.indices);
      g.uploaded = r;
    }
    let target: LM[] | undefined;
    if (manualMode || !lm) {
      if (!manualMode) return r.draw(null, { mirror, opacity, shade, torso });
      // manual placement: garment's own pose, scaled and moved where the shopper drags it
      const src = g.asset.landmarks;
      const sm = { x: (src[11].x + src[12].x) / 2, y: (src[11].y + src[12].y) / 2 };
      const s = ((W * 0.3) / Math.max(1, Math.hypot(src[12].x - src[11].x, src[12].y - src[11].y))) * fit;
      const mx = (mirror ? 1 - manual.current.x : manual.current.x) * W, my = manual.current.y * H;
      target = src.map((p) => ({ x: mx + (p.x - sm.x) * s, y: my + (p.y - sm.y) * s, v: p.v }));
    } else {
      const [ls, rs, lh, rh] = [lm[11], lm[12], lm[23], lm[24]];
      const sm = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 };
      const T = Math.hypot((lh.x + rh.x) / 2 - sm.x, (lh.y + rh.y) / 2 - sm.y);
      target = lm.map((p) => ({ x: sm.x + (p.x - sm.x) * fit, y: sm.y + (p.y - sm.y) * fit - lift * T, v: p.v }));
    }
    const ok = deformRig(g.rig, target, g.pos);
    const t = target;
    torso = [((t[11].x + t[12].x + t[23].x + t[24].x) / 4) / W, ((t[11].y + t[12].y + t[23].y + t[24].y) / 4) / H];
    r.draw(ok ? g.pos : null, { mirror, opacity, shade, torso: [Math.min(1, Math.max(0, torso[0])), Math.min(1, Math.max(0, torso[1]))] });
  }, []);

  // ---- live camera loop
  const loop = useCallback(async () => {
    const v = videoRef.current!;
    const r = ensureRenderer();
    let pose: Awaited<ReturnType<typeof videoPose>> | null = null;
    try {
      pose = await videoPose();
    } catch {
      setManualMode(true);
    }
    // segmentation (occlusion) loads in the background; the try-on works without it
    let seg: Awaited<ReturnType<typeof videoSegmenter>> | null = null;
    videoSegmenter().then((s) => (seg = s)).catch(() => {});
    filter.current.reset();
    occPrev.current = null;
    r.setOcclusion(null);
    const tick = () => {
      if (!streamRef.current) return;
      if (v.readyState >= 2 && v.videoWidth) {
        const W = v.videoWidth, H = v.videoHeight;
        let ts = performance.now();
        if (ts <= lastTs.current) ts = lastTs.current + 1;
        lastTs.current = ts;
        r.setSource(v, W, H);
        let lm: LM[] | undefined;
        if (pose && !params.current.manualMode) {
          const res = pose.detectForVideo(v, ts);
          const l = res.landmarks?.[0];
          if (l) {
            const f = filter.current.filter(l.map((p) => ({ x: p.x, y: p.y, v: p.visibility ?? 1 })), ts);
            lm = f.map((p) => ({ x: p.x * W, y: p.y * H, v: p.v }));
          } else filter.current.reset();
          setTrack(l ? "found" : "lost");
          // occlusion every other frame keeps the frame rate up
          if (seg && lm && frame.current++ % 2 === 0) {
            const sr = seg.segmentForVideo(v, ts);
            const occ = buildOcclusion(sr, lm, W, H, occPrev.current);
            sr.close();
            occPrev.current = occ;
            r.setOcclusion(occ?.data ?? null, occ?.w, occ?.h);
          }
        }
        compose(r, W, H, true, lm);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    tick();
  }, [compose]);

  const startCamera = async () => {
    setError("");
    setMode("loading");
    photoRef.current = null;
    try {
      ensureRenderer();
      const [stream] = await Promise.all([
        navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }),
        videoPose().catch(() => null),
      ]);
      streamRef.current = stream;
      const v = videoRef.current!;
      v.srcObject = stream;
      await v.play();
      setMode("camera");
      loop();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(/denied|NotAllowed/i.test(msg) ? "Camera permission was blocked. Allow camera access in your browser’s address bar, or upload a photo instead." : /NotFound|Requested device/i.test(msg) ? "No camera was found. You can upload a full-length photo instead." : `Couldn’t start the camera (${msg}).`);
      setMode("error");
    }
  };

  // ---- photo upload
  const renderPhoto = useCallback(() => {
    const p = photoRef.current, r = rendererRef.current;
    if (!p || !r) return;
    r.setSource(p.img, p.img.naturalWidth, p.img.naturalHeight);
    compose(r, p.img.naturalWidth, p.img.naturalHeight, false, p.lm);
  }, [compose]);

  const onPhoto = async (file: File) => {
    stop();
    setMode("loading");
    setError("");
    try {
      const img = new Image();
      img.src = URL.createObjectURL(file);
      await img.decode();
      // cap very large photos for speed
      const max = 1600;
      let src: HTMLImageElement = img;
      if (Math.max(img.naturalWidth, img.naturalHeight) > max) {
        const k = max / Math.max(img.naturalWidth, img.naturalHeight);
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * k);
        c.height = Math.round(img.naturalHeight * k);
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
        src = new Image();
        src.src = c.toDataURL("image/jpeg", 0.92);
        await src.decode();
      }
      const W = src.naturalWidth, H = src.naturalHeight;
      const r = ensureRenderer();
      let lm: LM[] | undefined;
      try {
        const res = (await imagePose()).detect(src);
        lm = res.landmarks?.[0]?.map((p) => ({ x: p.x * W, y: p.y * H, v: p.visibility ?? 1 }));
        setTrack(lm ? "found" : "lost");
        if (!lm) setManualMode(true);
        const seg = await imageSegmenter();
        const sr = seg.segment(src);
        const occ = buildOcclusion(sr, lm, W, H);
        sr.close();
        r.setOcclusion(occ?.data ?? null, occ?.w, occ?.h);
      } catch {
        setManualMode(true);
      }
      photoRef.current = { img: src, lm };
      if (garmentRef.current) garmentRef.current.rig.enable = [1, 1, 1, 1];
      setMode("photo");
      renderPhoto();
    } catch (e) {
      setError(`Couldn’t read that photo (${e instanceof Error ? e.message : e}).`);
      setMode("error");
    }
  };
  // redraw the still photo when controls change
  useEffect(() => {
    if (mode !== "photo") return;
    const id = requestAnimationFrame(() => renderPhoto());
    return () => cancelAnimationFrame(id);
  }, [mode, fit, lift, opacity, shade, manualMode, garmentReady, renderPhoto]);

  // manual drag (coords are in display space; compose() un-mirrors them)
  const onPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!params.current.manualMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const m = manual.current;
    const x = (e.clientX - rect.left) / rect.width, y = (e.clientY - rect.top) / rect.height;
    if (e.type === "pointerdown") {
      m.drag = true;
      m.ox = x - m.x;
      m.oy = y - m.y;
      e.currentTarget.setPointerCapture(e.pointerId);
    } else if (e.type === "pointermove" && m.drag) {
      m.x = x - m.ox;
      m.y = y - m.oy;
      if (mode === "photo") renderPhoto();
    } else if (e.type === "pointerup") m.drag = false;
  };

  const snapshot = () => {
    const c = canvasRef.current;
    if (!c) return;
    const a = document.createElement("a");
    a.download = `libaas-tryon-${product.slug}.png`;
    a.href = c.toDataURL("image/png");
    a.click();
    ui.notify("Look saved to your device");
  };

  const live = mode === "camera" || mode === "photo";

  return (
    <div className="flex flex-col gap-4">
      <div className="relative aspect-[3/4] overflow-hidden rounded-3xl bg-neutral-950 text-white">
        <video ref={videoRef} playsInline muted className="hidden" />
        <canvas ref={canvasRef} onPointerDown={onPointer} onPointerMove={onPointer} onPointerUp={onPointer} className={cn("absolute inset-0 h-full w-full object-cover", live ? "opacity-100" : "opacity-0", manualMode && live && "cursor-grab touch-none active:cursor-grabbing")} />

        {!live && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 p-8 text-center">
            <div className="relative h-48 w-36 overflow-hidden rounded-2xl opacity-90">
              <GarmentImage product={product} color={color} className="relative" />
            </div>
            {mode === "loading" ? (
              <p className="flex items-center gap-2 text-sm text-white/80"><Loader2 className="animate-spin" size={16} /> Starting camera & body tracking…</p>
            ) : (
              <>
                <div>
                  <p className="font-display text-2xl">See it on you</p>
                  <p className="mx-auto mt-2 max-w-xs text-sm text-white/70">Stand 1.5–2 m from your camera so your shoulders and hips are in view. The {product.name.toLowerCase()} will move with you in real time.</p>
                </div>
                {error && <p className="max-w-xs rounded-xl bg-red-500/15 px-4 py-2 text-xs text-red-200">{error}</p>}
                <div className="flex flex-wrap justify-center gap-2">
                  <button onClick={startCamera} className="btn bg-white text-ink hover:bg-white/90"><Camera size={16} /> Start camera</button>
                  <label className="btn cursor-pointer border border-white/30 hover:bg-white/10">
                    <ImageUp size={16} /> Upload photo
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onPhoto(e.target.files[0])} />
                  </label>
                </div>
                <p className="flex items-center gap-1.5 text-[11px] text-white/50"><ShieldCheck size={12} /> Processed on your device. Nothing is uploaded or stored.</p>
              </>
            )}
          </div>
        )}

        {live && (
          <>
            <div className="absolute start-3 top-3 flex flex-col items-start gap-1.5">
              <div className="flex items-center gap-2 rounded-full bg-black/50 px-3 py-1.5 text-[11px] backdrop-blur">
                <span className={cn("size-2 rounded-full", manualMode ? "bg-amber-400" : tracking === "found" ? "animate-pulse bg-emerald-400" : "bg-red-400")} />
                {manualMode ? "Manual fit · drag to position" : tracking === "found" ? "Body tracked" : "Step back so your upper body is visible"}
              </div>
              {garmentState === "preparing" && (
                <div className="flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1.5 text-[11px] backdrop-blur"><Loader2 size={11} className="animate-spin" /> Preparing garment…</div>
              )}
            </div>
            <div className="absolute end-3 top-3 flex gap-2">
              <button onClick={() => setShowAdjust((s) => !s)} className="grid size-9 place-items-center rounded-full bg-black/50 backdrop-blur" aria-label="Adjust fit"><SlidersHorizontal size={16} /></button>
              <button onClick={snapshot} className="grid size-9 place-items-center rounded-full bg-black/50 backdrop-blur" aria-label="Save snapshot"><Download size={16} /></button>
              <button
                onClick={() => {
                  stop();
                  photoRef.current = null;
                  setMode("idle");
                  setTrack("none");
                }}
                className="grid size-9 place-items-center rounded-full bg-black/50 backdrop-blur"
                aria-label="Stop camera"
              >
                <CameraOff size={16} />
              </button>
            </div>
            {showAdjust && (
              <div className="absolute inset-x-3 bottom-3 space-y-3 rounded-2xl bg-black/60 p-4 text-xs backdrop-blur-md">
                <Range label="Size" min={0.8} max={1.3} step={0.01} value={fit} onChange={setFit} />
                <Range label="Position" min={-0.25} max={0.25} step={0.01} value={lift} onChange={setLift} />
                <Range label="Lighting" min={0} max={1} step={0.01} value={shade} onChange={setShade} />
                <Range label="Opacity" min={0.4} max={1} step={0.01} value={opacity} onChange={setOpacity} />
                <div className="flex gap-2">
                  <button onClick={() => setManualMode((m) => !m)} className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5"><Move size={12} /> {manualMode ? "Use auto-fit" : "Place manually"}</button>
                  <button onClick={() => { setFit(1); setLift(0); setOpacity(1); setShade(0.45); }} className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5"><RefreshCw size={12} /> Reset</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* controls */}
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-medium">{product.name}</p>
            <p className="text-sm text-muted">{money(product.price)} · {color}</p>
          </div>
          <span className="flex items-center gap-1 rounded-full bg-cream px-2.5 py-1 text-[11px]" title={garmentState === "art" ? "No usable model photo for this item, showing an illustrated garment" : "Garment taken from the product photo"}>
            {garmentState === "preparing" ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
            {garmentState === "photo" ? "Real garment" : garmentState === "art" ? "Illustrated" : "Preparing"}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {product.colors.map((c) => (
            <button key={c.name} onClick={() => onColor(c.name)} className={cn("flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs", color === c.name ? "border-ink" : "border-line")}>
              <span className="size-3.5 rounded-full border border-black/10" style={{ background: c.hex }} /> {c.name}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {product.sizes.map((s) => (
            <button key={s} disabled={!product.stock[s]} onClick={() => setSize(s)} className={cn("min-w-11 rounded-lg border px-3 py-2 text-xs font-medium disabled:line-through disabled:opacity-30", size === s ? "border-ink bg-ink text-white" : "border-line")}>{s}</button>
          ))}
        </div>
        <button
          className="btn-dark w-full py-3.5"
          disabled={!product.stock[size]}
          onClick={() => {
            addToCart(product.id, size, color);
            ui.notify(`Added ${product.name} (${size}) to bag`);
          }}
        >
          <ShoppingBag size={16} /> Add to bag
        </button>
        {picker && onProduct && (
          <div>
            <p className="eyebrow mb-2">Try something else</p>
            <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {picker.map((p) => (
                <button key={p.id} onClick={() => onProduct(p)} className={cn("h-24 w-18 shrink-0 overflow-hidden rounded-xl border-2 bg-cream", p.id === product.id ? "border-ink" : "border-transparent")} title={p.name}>
                  <GarmentImage product={p} />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Range({ label, ...p }: { label: string; min: number; max: number; step: number; value: number; onChange: (n: number) => void }) {
  return (
    <label className="flex items-center gap-3">
      <span className="w-14 text-white/70">{label}</span>
      <input type="range" min={p.min} max={p.max} step={p.step} value={p.value} onChange={(e) => p.onChange(Number(e.target.value))} className="flex-1 accent-white" />
    </label>
  );
}
