"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Camera, Download, Eye, Loader2, Radio, Square } from "lucide-react";
import type { ImageSegmenter, PoseLandmarker } from "@mediapipe/tasks-vision";
import { useStore } from "@/lib/store";
import { market } from "@/lib/market";
import { cn } from "@/lib/utils";
import { canTryOn } from "@/lib/tryon/can-try-on";
import { prepareGarment } from "@/lib/tryon/garment-asset";
import { videoPose, videoSegmenter } from "@/lib/tryon/vision";
import { H, W, buildCloth, buildPerson, labelsFromMasks, loadModel, runModel, toImageData, type Kind, type Pt } from "@/lib/tryon/lvton";
import type { Gender, Product } from "@/lib/types";

type Stage = "idle" | "loading" | "live" | "missing" | "error";
const FULL = ["thobe", "abaya", "bisht", "dress", "kaftan", "jalabiya"];
const kindOf = (p: Product): Kind => (FULL.includes(p.silhouette) ? "full" : "top");
const PROC_W = 384, PROC_H = 512; // MediaPipe input (3:4)

/** Real-time try-on with our own model (LIBAAS-VTON) running on the shopper's device. */
export function LiveTryOn() {
  const all = useStore((s) => s.products);
  const [gender, setGender] = useState<Gender>("men");
  const list = all.filter((p) => p.active && p.gender === gender && p.images?.length && canTryOn(p));
  const [pid, setPid] = useState<string>();
  const demo = market().tryOnDemo?.[gender];
  const product = list.find((p) => p.id === pid) ?? list.find((p) => p.slug === demo) ?? list[0];
  const [colorPick, setColor] = useState<string>();
  const color = product?.colors.find((c) => c.name === colorPick)?.name ?? product?.colors[0]?.name ?? "";
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState("");
  const [found, setFound] = useState(false);
  const [fps, setFps] = useState(0);
  const [backend, setBackend] = useState("");
  const garmentKey = product ? `${product.id}|${color}` : "";
  const [readyKey, setReadyKey] = useState("");
  const garmentReady = readyKey === garmentKey;

  const videoRef = useRef<HTMLVideoElement>(null);
  const viewRef = useRef<HTMLCanvasElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const raf = useRef(0);
  const busy = useRef(false);
  const lastTs = useRef(0);
  const cloth = useRef<{ cloth: Float32Array; mask: Float32Array; kind: Kind } | null>(null);
  const overlay = useRef<HTMLCanvasElement | null>(null);
  const peekRef = useRef(false);
  const times = useRef<number[]>([]);

  // garment: cut out of the product photo (same as the other try-ons), then sized like the training photos
  useEffect(() => {
    if (!product) return;
    let live = true;
    prepareGarment(product, color).then((a) => {
      if (!live) return;
      cloth.current = { ...buildCloth(a.canvas), kind: kindOf(product) };
      setReadyKey(garmentKey);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [garmentKey]);

  function stop() {
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    overlay.current = null;
  }
  useEffect(() => () => stop(), []);

  async function start() {
    setError("");
    setStage("loading");
    try {
      const camP = navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
      let model, pose, seg, cam;
      try {
        [model, pose, seg, cam] = await Promise.all([loadModel(), videoPose(), videoSegmenter(), camP]);
      } catch (e) {
        camP.then((c) => c.getTracks().forEach((t) => t.stop())).catch(() => {}); // release the camera
        throw e;
      }
      setBackend(model.backend === "webgpu" ? "GPU" : "CPU");
      stream.current = cam;
      const v = videoRef.current!;
      v.srcObject = cam;
      await v.play();
      setStage("live");
      loop(model.s, pose, seg);
    } catch (e) {
      stop();
      const msg = e instanceof Error ? e.message : String(e);
      if (msg === "missing") return setStage("missing");
      setError(/denied|NotAllowed/i.test(msg) ? "Camera permission was blocked. Allow camera access in your browser’s address bar." : "Couldn’t start the live try-on on this device.");
      setStage("error");
    }
  }

  function loop(model: Awaited<ReturnType<typeof loadModel>>["s"], pose: PoseLandmarker, seg: ImageSegmenter) {
    const v = videoRef.current!, view = viewRef.current!;
    const proc = document.createElement("canvas");
    proc.width = PROC_W;
    proc.height = PROC_H;
    const pg = proc.getContext("2d", { willReadFrequently: true })!;
    const small = document.createElement("canvas");
    small.width = W;
    small.height = H;
    const sg = small.getContext("2d", { willReadFrequently: true })!;
    const out = document.createElement("canvas");
    out.width = W;
    out.height = H;
    const og = out.getContext("2d")!;

    const tick = () => {
      if (!stream.current) return;
      const vw = v.videoWidth, vh = v.videoHeight;
      if (vw && vh) {
        // centre 3:4 crop of the camera, the framing the model was trained on
        const cw = Math.min(vw, vh * 0.75), ch = cw / 0.75, cx = (vw - cw) / 2, cy = (vh - ch) / 2;
        if (view.width !== Math.round(cw) || view.height !== Math.round(ch)) {
          view.width = Math.round(cw);
          view.height = Math.round(ch);
        }
        const g = view.getContext("2d")!;
        g.drawImage(v, cx, cy, cw, ch, 0, 0, view.width, view.height);
        if (overlay.current && !peekRef.current) {
          g.save();
          g.filter = "blur(0.6px)";
          g.drawImage(overlay.current, 0, 0, view.width, view.height);
          g.restore();
        }
        // run the model when the previous frame is done (keeps the camera smooth on slow devices)
        if (!busy.current && cloth.current) {
          busy.current = true;
          let ts = performance.now();
          if (ts <= lastTs.current) ts = lastTs.current + 1;
          lastTs.current = ts;
          pg.drawImage(v, cx, cy, cw, ch, 0, 0, PROC_W, PROC_H);
          const pr = pose.detectForVideo(proc, ts);
          const l = pr.landmarks?.[0];
          const lm: Pt[] | null = l ? l.map((p) => ({ x: p.x, y: p.y, v: p.visibility ?? 1 })) : null;
          setFound(!!lm);
          const sr = seg.segmentForVideo(proc, ts);
          const labels = sr.confidenceMasks?.length ? labelsFromMasks(sr.confidenceMasks) : null;
          sr.close();
          if (!lm || !labels) {
            overlay.current = null;
            busy.current = false;
          } else {
            sg.drawImage(proc, 0, 0, W, H);
            const { person, region } = buildPerson(sg.getImageData(0, 0, W, H).data, labels, lm, cloth.current.kind);
            const c = cloth.current;
            runModel(model, person, c.cloth, c.mask)
              .then((res) => {
                og.putImageData(toImageData(res, region), 0, 0);
                overlay.current = out;
                const now = performance.now();
                times.current = [...times.current.filter((t) => now - t < 1000), now];
                setFps(times.current.length);
              })
              .catch(() => (overlay.current = null))
              .finally(() => (busy.current = false));
          }
        }
      }
      raf.current = requestAnimationFrame(tick);
    };
    tick();
  }

  function save() {
    const view = viewRef.current;
    if (!view) return;
    const c = document.createElement("canvas");
    c.width = view.width;
    c.height = view.height;
    const g = c.getContext("2d")!;
    g.translate(c.width, 0);
    g.scale(-1, 1);
    g.drawImage(view, 0, 0);
    const a = document.createElement("a");
    a.download = "libaas-live-try-on.png";
    a.href = c.toDataURL("image/png");
    a.click();
  }

  const live = stage === "live";
  return (
    <div className="container-x grid gap-10 py-10 lg:grid-cols-[1fr_380px]">
      <div className="min-w-0">
        <div className="relative mx-auto aspect-[3/4] w-full max-w-md overflow-hidden rounded-3xl bg-neutral-900">
          <video ref={videoRef} playsInline muted className="hidden" />
          <canvas ref={viewRef} className={cn("absolute inset-0 size-full -scale-x-100 object-cover", !live && "hidden")} />
          {!live && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center text-white">
              <div>
                <Radio className="mx-auto mb-4 opacity-80" size={40} />
                <p className="font-display text-3xl">Live Try-On</p>
                <p className="mx-auto mt-2 max-w-xs text-sm text-white/70">Our own AI dresses you live, right on your phone. Nothing is uploaded.</p>
                {stage === "loading" ? (
                  <p className="mt-6 flex items-center justify-center gap-2 text-sm"><Loader2 className="animate-spin" size={16} /> Loading the AI model…</p>
                ) : stage === "missing" ? (
                  <p className="mx-auto mt-6 max-w-xs rounded-2xl bg-white/10 p-4 text-sm">Our live try-on model is still training. It will switch on here automatically once it’s installed.</p>
                ) : (
                  <button onClick={start} disabled={!product} className="btn-light mt-6 py-2.5"><Camera size={16} /> Start camera</button>
                )}
                {error && <p className="mx-auto mt-4 max-w-xs text-sm text-red-300">{error}</p>}
              </div>
            </div>
          )}
          {live && (
            <>
              <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs text-white"><span className={cn("size-2 rounded-full", found ? "bg-emerald-400" : "bg-amber-400")} />{found ? `Live · ${fps} fps · ${backend}` : "Step back so we can see you"}</span>
                <div className="flex gap-2">
                  <button onPointerDown={() => (peekRef.current = true)} onPointerUp={() => (peekRef.current = false)} onPointerLeave={() => (peekRef.current = false)} aria-label="Hold to compare" title="Hold to compare" className="grid size-9 place-items-center rounded-full bg-black/60 text-white"><Eye size={16} /></button>
                  <button onClick={save} aria-label="Save picture" className="grid size-9 place-items-center rounded-full bg-black/60 text-white"><Download size={16} /></button>
                </div>
              </div>
              {!garmentReady && <p className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-2 text-xs text-white"><Loader2 size={12} className="animate-spin" /> Preparing garment…</p>}
            </>
          )}
        </div>
      </div>

      <aside className="min-w-0 space-y-6">
        <div>
          <p className="text-xs font-semibold tracking-widest text-muted uppercase">Beta · LIBAAS AI</p>
          <h1 className="mt-1 font-display text-4xl">Live Try-On</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">Real-time try-on by our own AI model. It runs on your device: free, instant and private. Pick a product and move: it follows you live.</p>
        </div>
        <div className="flex gap-2">
          {(["men", "women"] as Gender[]).map((g) => (
            <button key={g} onClick={() => { setGender(g); setPid(undefined); setColor(undefined); }} className={cn("chip", gender === g && "bg-ink text-white")}>{g === "men" ? "Men" : "Women"}</button>
          ))}
        </div>
        {product && (
          <div>
            <p className="font-semibold">{product.name}</p>
            <p className="mt-0.5 text-xs text-muted">{color}</p>
            <div className="mt-3 flex gap-3">
              {product.colors.map((c) => (
                <button key={c.name} onClick={() => setColor(c.name)} aria-label={c.name} title={c.name} className={cn("size-8 rounded-full border border-line ring-offset-2", color === c.name && "ring-2 ring-ink")} style={{ background: c.hex }} />
              ))}
            </div>
          </div>
        )}
        <div className="grid grid-cols-4 gap-2">
          {list.slice(0, 12).map((p) => (
            <button key={p.id} onClick={() => { setPid(p.id); setColor(undefined); }} aria-label={p.name} className={cn("aspect-[3/4] overflow-hidden rounded-xl border-2", p.id === product?.id ? "border-ink" : "border-transparent")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.images?.[0]} alt="" className="size-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
        {live && <button onClick={() => { stop(); setStage("idle"); }} className="btn-light w-full py-2.5"><Square size={14} /> Stop camera</button>}
        <div className="flex flex-col gap-2 text-sm">
          <Link href="/try-on/3d" className="underline underline-offset-4">3D try-on with size advice</Link>
          <Link href="/try-on/ai" className="underline underline-offset-4">AI photo try-on (HD)</Link>
        </div>
      </aside>
    </div>
  );
}
