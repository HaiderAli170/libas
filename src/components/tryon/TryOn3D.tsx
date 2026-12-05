"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Camera, Download, ImageUp, Loader2, Box, Sparkles, X } from "lucide-react";
import { AI_STEPS, runAiTryOn, shrinkDataUrl } from "@/lib/tryon/ai-client";
import { CATEGORY_META } from "@/lib/data";
import { Garment3D, type Style3D } from "@/lib/tryon3d/garment3d";
import { imagePose, videoPose } from "@/lib/tryon/vision";
import { prepareGarment } from "@/lib/tryon/garment-asset";
import { canTryOn } from "@/lib/tryon/can-try-on";
import { useStore } from "@/lib/store";
import { market } from "@/lib/market";
import { cn } from "@/lib/utils";
import { adviseSize, lengthSized } from "@/lib/tryon/fit";
import { FitAdvisor } from "./FitAdvisor";
import type { Gender, Product, Silhouette } from "@/lib/types";

/** Garments the 3D body suits: full-length or long tops. */
const FITS_3D: Silhouette[] = ["thobe", "abaya", "bisht", "dress", "kurta", "kameez"];
const styleOf = (p: Product): Style3D => (["abaya", "bisht", "dress"].includes(p.silhouette) ? "abaya" : "thobe");

type Mode = "idle" | "loading" | "camera" | "photo" | "error";

/** 3D try-on prototype: procedural 3D thobe / abaya on the live camera or a photo. */
export function TryOn3D() {
  const all = useStore((s) => s.products);
  const [gender, setGender] = useState<Gender>("men");
  const list = all.filter((p) => p.active && p.gender === gender && canTryOn(p) && FITS_3D.includes(p.silhouette));
  const [pid, setPid] = useState<string>();
  const demo = market().tryOnDemo?.[gender];
  const product = list.find((p) => p.id === pid) ?? list.find((p) => p.slug === demo) ?? list[0];
  const [colorPick, setColor] = useState<string>();
  const color = product?.colors.find((c) => c.name === colorPick)?.name ?? product?.colors[0]?.name ?? "";
  const [garmentReady, setGarmentReady] = useState("");
  const [height, setHeight] = useState(172);
  const [sizePick, setSizePick] = useState<string>();
  const [ratio, setRatio] = useState<number | null>(null);
  const sizes = product?.sizes ?? [];
  const pickedSize = sizePick && sizes.includes(sizePick) ? sizePick : sizes[Math.floor((sizes.length - 1) / 2)] ?? "";
  const advice = product ? adviseSize(product, pickedSize, height, ratio) : null;
  const renderFit = advice?.render ?? { length: 0, width: 1 };
  const [mode, setMode] = useState<Mode>("idle");
  const [found, setFound] = useState(false);
  const [error, setError] = useState("");
  const [size, setSize] = useState<[number, number]>([4, 3]);
  const [hd, setHd] = useState<{ busy: boolean; step: number; image?: string; error?: string } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Garment3D | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const raf = useRef(0);
  const garmentKey = product ? `${product.id}|${color}` : "";
  const garment = useRef<{ key: string; canvas: HTMLCanvasElement; lm: { x: number; y: number; v: number }[]; style: Style3D } | null>(null);

  const getEngine = () => {
    if (!engine.current) engine.current = new Garment3D(canvasRef.current!);
    const g = garment.current;
    if (g) engine.current.setGarment(g.canvas, g.lm, g.style);
    return engine.current;
  };


  function stop(dispose = false) {
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (dispose) {
      engine.current?.dispose();
      engine.current = null;
    }
  }

  async function startCamera() {
    setError("");
    setMode("loading");
    try {
      const [s, pose] = await Promise.all([
        navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }),
        videoPose(),
      ]);
      stop();
      stream.current = s;
      const v = videoRef.current!;
      v.srcObject = s;
      await v.play();
      const W = v.videoWidth, H = v.videoHeight;
      setSize([W, H]);
      const e = getEngine();
      e.resize(W, H);
      setMode("camera");
      const probe = document.createElement("canvas");
      probe.width = 16;
      probe.height = 12;
      const pc = probe.getContext("2d", { willReadFrequently: true })!;
      let last = 0, n = 0, wasFound = false;
      const tick = () => {
        if (!stream.current) return;
        let ts = performance.now();
        if (ts <= last) ts = last + 1;
        last = ts;
        const res = pose.detectForVideo(v, ts);
        const ok = e.update(res.landmarks?.[0], res.worldLandmarks?.[0], W, H);
        if (ok !== wasFound) setFound((wasFound = ok));
        if (n % 30 === 0 && e.ratio !== null) setRatio(e.ratio);
        if (n++ % 20 === 0) {
          pc.drawImage(v, 0, 0, 16, 12);
          const d = pc.getImageData(0, 0, 16, 12).data;
          let sum = 0;
          for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
          e.setRoomLight(sum / (d.length / 4) / 255);
        }
        e.render();
        raf.current = requestAnimationFrame(tick);
      };
      tick();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(/denied|NotAllowed/i.test(msg) ? "Camera permission was blocked. Allow camera access in your browser’s address bar, or upload a photo instead." : "Couldn’t start the camera. You can upload a full-length photo instead.");
      setMode("error");
    }
  }

  async function photoPass() {
    const img = imgRef.current;
    if (!img?.naturalWidth) return;
    const W = img.naturalWidth, H = img.naturalHeight;
    const e = getEngine();
    e.resize(W, H);
    const res = (await imagePose()).detect(img);
    const ok = e.update(res.landmarks?.[0], res.worldLandmarks?.[0], W, H, true);
    setFound(ok);
    if (ok) setRatio(e.ratio);
    if (!ok) setError("We couldn’t find a person in this photo. Use a full-length photo, facing the camera.");
    e.render();
  }

  function onPhoto(file?: File) {
    if (!file) return;
    stop();
    setError("");
    setMode("loading");
    const img = imgRef.current!;
    img.onload = async () => {
      setSize([img.naturalWidth, img.naturalHeight]);
      setMode("photo");
      await photoPass();
    };
    img.src = URL.createObjectURL(file);
  }

  /** The shopper's own frame (no 3D overlay), as shown on screen. */
  function plainFrame() {
    const bg = mode === "camera" ? videoRef.current! : imgRef.current!;
    const [W, H] = size;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    if (mode === "camera") {
      g.translate(W, 0);
      g.scale(-1, 1);
    }
    g.drawImage(bg, 0, 0, W, H);
    return c.toDataURL("image/jpeg", 0.92);
  }

  /** Freeze this moment and let the AI render a photo-real version of the 3D preview. */
  async function makeReal() {
    if (!product) return;
    const frame = plainFrame();
    setHd({ busy: true, step: 0 });
    const t = setInterval(() => setHd((h) => (h?.busy ? { ...h, step: Math.min(h.step + 1, AI_STEPS.length - 1) } : h)), 3500);
    try {
      const { url } = await shrinkDataUrl(frame);
      const image = await runAiTryOn({
        person: url,
        garmentUrl: product.images![product.tryOnImage ?? 0] ?? product.images![0],
        name: product.name,
        kind: CATEGORY_META[product.category].label.toLowerCase(),
        color,
        size: pickedSize,
        fit: advice?.verdict,
      });
      setHd({ busy: false, step: 0, image });
    } catch (e) {
      setHd({ busy: false, step: 0, error: e instanceof Error ? e.message : String(e) });
    } finally {
      clearInterval(t);
    }
  }

  function save() {
    if (hd?.image) {
      const a = document.createElement("a");
      a.download = "libaas-try-on-hd.png";
      a.href = hd.image;
      return a.click();
    }
    const bg = mode === "camera" ? videoRef.current! : imgRef.current!;
    const [W, H] = size;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    if (mode === "camera") {
      g.translate(W, 0);
      g.scale(-1, 1);
    }
    g.drawImage(bg, 0, 0, W, H);
    g.drawImage(canvasRef.current!, 0, 0, W, H);
    const a = document.createElement("a");
    a.download = "libaas-3d-try-on.png";
    a.href = c.toDataURL("image/png");
    a.click();
  }

  // cut the real garment out of the product photo (shared with the photo try-on)
  useEffect(() => {
    if (!product) return;
    let live = true;
    prepareGarment(product, color).then((a) => {
      if (!live) return;
      garment.current = { key: garmentKey, canvas: a.canvas, lm: a.landmarks, style: styleOf(product) };
      engine.current?.setGarment(a.canvas, a.landmarks, styleOf(product));
      setGarmentReady(garmentKey);
      if (imgRef.current?.naturalWidth && !stream.current) photoPass();
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [garmentKey]);

  useEffect(() => () => stop(true), []);

  // the chosen size changes how the garment hangs on the shopper
  useEffect(() => {
    engine.current?.setFit(renderFit);
    if (mode === "photo") photoPass();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renderFit.length, renderFit.width]);

  const live = mode === "camera" || mode === "photo";
  return (
    <div className="container-x grid gap-10 py-10 lg:grid-cols-[1fr_380px]">
      <div>
        <div className="relative mx-auto w-full max-w-3xl overflow-hidden rounded-3xl bg-neutral-900" style={{ aspectRatio: `${size[0]} / ${size[1]}` }}>
          <div className={cn("absolute inset-0", mode === "camera" && "-scale-x-100")}>
            <video ref={videoRef} playsInline muted className={cn("absolute inset-0 size-full", mode !== "camera" && "hidden")} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={imgRef} alt="" className={cn("absolute inset-0 size-full", mode !== "photo" && "hidden")} />
            <canvas ref={canvasRef} className={cn("absolute inset-0 size-full", !live && "hidden")} />
          </div>
          {!live && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center text-white">
              <div>
                <Box className="mx-auto mb-4 opacity-80" size={40} />
                <p className="font-display text-3xl">3D Try-On</p>
                <p className="mx-auto mt-2 max-w-sm text-sm text-white/70">A 3D garment that turns, bends and swings with you. Stand back so your whole body is in view.</p>
                {mode === "loading" ? (
                  <p className="mt-6 flex items-center justify-center gap-2 text-sm"><Loader2 className="animate-spin" size={16} /> Starting…</p>
                ) : (
                  <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <button onClick={startCamera} className="btn-light py-2.5"><Camera size={16} /> Start camera</button>
                    <label className="btn cursor-pointer border border-white/40 py-2.5 text-white"><ImageUp size={16} /> Upload photo<input type="file" accept="image/*" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} /></label>
                  </div>
                )}
                {error && <p className="mt-4 text-sm text-red-300">{error}</p>}
              </div>
            </div>
          )}
          {live && (
            <div className="absolute inset-x-3 top-3 flex items-center justify-between">
              <span className="flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs text-white"><span className={cn("size-2 rounded-full", found ? "bg-emerald-400" : "bg-amber-400")} />{found ? "Body tracked in 3D" : "Step back so we can see you"}</span>
              <button onClick={save} aria-label="Save picture" className="grid size-9 place-items-center rounded-full bg-black/60 text-white"><Download size={16} /></button>
            </div>
          )}
          {live && !hd && found && (
            <button onClick={makeReal} className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-ink shadow-xl transition hover:scale-105"><Sparkles size={16} /> Make it real (HD)</button>
          )}
          {hd && (
            <div className="absolute inset-0 grid place-items-center bg-black/70 text-center text-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {hd.image && <img src={hd.image} alt="You wearing the garment, photo-real" className="absolute inset-0 size-full object-contain" />}
              {hd.busy && <p className="flex items-center gap-2 text-sm"><Loader2 className="animate-spin" size={16} /> {AI_STEPS[hd.step]}</p>}
              {hd.error && <p className="max-w-sm px-6 text-sm text-red-200">{hd.error}</p>}
              {!hd.busy && (
                <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2">
                  {hd.image && <button onClick={save} className="flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-ink"><Download size={16} /> Save</button>}
                  <button onClick={() => setHd(null)} className="flex items-center gap-2 rounded-full bg-black/70 px-4 py-2.5 text-sm text-white"><X size={16} /> Back to live</button>
                </div>
              )}
            </div>
          )}
        </div>
        {live && error && <p className="mt-3 text-center text-sm text-sale">{error}</p>}
      </div>

      <aside className="space-y-6">
        <div>
          <p className="text-xs font-semibold tracking-widest text-muted uppercase">Beta</p>
          <h1 className="mt-1 font-display text-4xl">3D Try-On</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">The real garment from our catalogue on a 3D body: turn sideways, raise your arms or walk, and it moves with you.</p>
        </div>
        <div className="flex gap-2">
          {(["men", "women"] as Gender[]).map((g) => (
            <button key={g} onClick={() => { setGender(g); setPid(undefined); setColor(undefined); setHeight(g === "men" ? 172 : 160); }} className={cn("chip capitalize", gender === g && "bg-ink text-white")}>{g === "men" ? "Men" : "Women"}</button>
          ))}
        </div>
        {product && (
          <div>
            <p className="font-semibold">{product.name}</p>
            <p className="mt-0.5 flex items-center gap-2 text-xs text-muted">{color}{garmentReady !== garmentKey && <><Loader2 size={12} className="animate-spin" /> Preparing garment…</>}</p>
            <div className="mt-3 flex gap-3">
              {product.colors.map((c) => (
                <button key={c.name} onClick={() => setColor(c.name)} aria-label={c.name} title={c.name} className={cn("size-8 rounded-full border border-line ring-offset-2", color === c.name && "ring-2 ring-ink")} style={{ background: c.hex }} />
              ))}
            </div>
          </div>
        )}
        {product && sizes.length > 1 && (
          <FitAdvisor sizes={sizes} size={pickedSize} onSize={setSizePick} height={height} onHeight={setHeight} advice={advice} byLength={lengthSized(product)} measured={ratio !== null} />
        )}
        <div className="grid grid-cols-4 gap-2">
          {list.slice(0, 12).map((p) => (
            <button key={p.id} onClick={() => { setPid(p.id); setColor(undefined); }} aria-label={p.name} className={cn("aspect-[3/4] overflow-hidden rounded-xl border-2", p.id === product?.id ? "border-ink" : "border-transparent")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.images?.[0]} alt="" className="size-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
        {live && (
          <div className="flex gap-3">
            <button onClick={() => { stop(); setMode("idle"); setFound(false); }} className="btn-light flex-1 py-2.5">Stop</button>
            <label className="btn-light flex-1 cursor-pointer py-2.5"><ImageUp size={16} /> Photo<input type="file" accept="image/*" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} /></label>
          </div>
        )}
        <p className="rounded-2xl bg-cream p-4 text-xs leading-relaxed text-muted">Everything runs on your device; nothing is uploaded. The fabric comes from the product photo; for full 360° detail, a product can also get its own 3D file from a fashion 3D designer.</p>
        <Link href="/try-on" className="block text-sm underline underline-offset-4">Back to the photo try-on</Link>
      </aside>
    </div>
  );
}
