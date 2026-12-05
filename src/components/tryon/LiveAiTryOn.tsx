"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Radio, Square, Sparkles } from "lucide-react";
import type { RealTimeClient } from "@decartai/sdk";
import { useStore } from "@/lib/store";
import { market } from "@/lib/market";
import { CATEGORY_META } from "@/lib/data";
import { cn } from "@/lib/utils";
import type { Gender, Product } from "@/lib/types";

const MODEL = "lucy-vton-latest";
const ERRORS: Record<string, string> = {
  not_configured: "Live AI try-on isn’t switched on yet. The store owner needs to add a Decart API key.",
  rate_limited: "You’ve used Live AI a few times this hour. Please try again a little later.",
};
const FALLBACK = "Live AI couldn’t start. Please try again in a moment.";

type Stage = "idle" | "connecting" | "live" | "ended" | "error";

const prompt = (p: Product, color: string) =>
  `Substitute the person's current outfit with the ${CATEGORY_META[p.category].label.toLowerCase()} in the reference image (${p.name}${color ? `, ${color}` : ""}). Copy its exact colour, fabric, embroidery, trims, collar, sleeves and full length. Keep the person's face, hair, body, pose and background unchanged.`;

/** Real-time AI try-on: the camera is streamed to Decart's lucy-vton model, which redraws the shopper wearing the garment live. */
export function LiveAiTryOn() {
  const all = useStore((s) => s.products);
  const [gender, setGender] = useState<Gender>("men");
  const list = all.filter((p) => p.active && p.gender === gender && p.images?.length);
  const [pid, setPid] = useState<string>();
  const demo = market().tryOnDemo?.[gender];
  const product = list.find((p) => p.id === pid) ?? list.find((p) => p.slug === demo) ?? list[0];
  const [colorPick, setColor] = useState<string>();
  const color = product?.colors.find((c) => c.name === colorPick)?.name ?? product?.colors[0]?.name ?? "";
  const garmentUrl = product ? product.images![product.tryOnImage ?? 0] ?? product.images![0] : "";
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState("");
  const [left, setLeft] = useState(0);
  const outRef = useRef<HTMLVideoElement>(null);
  const camRef = useRef<HTMLVideoElement>(null);
  const rt = useRef<RealTimeClient | null>(null);
  const cam = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  function stop(next: Stage = "ended") {
    clearInterval(timer.current);
    rt.current?.disconnect();
    rt.current = null;
    cam.current?.getTracks().forEach((t) => t.stop());
    cam.current = null;
    setStage((s) => (s === "error" ? s : next));
  }

  async function start() {
    if (!product) return;
    setError("");
    setStage("connecting");
    try {
      const r = await fetch("/api/tryon/live-token", { method: "POST" });
      const j = (await r.json().catch(() => ({}))) as { apiKey?: string; seconds?: number; error?: string };
      if (!j.apiKey) throw new Error((j.error && ERRORS[j.error]) || FALLBACK);
      const { createDecartClient, models } = await import("@decartai/sdk");
      const model = models.realtime(MODEL);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", frameRate: model.fps, width: model.width, height: model.height } });
      cam.current = stream;
      if (camRef.current) camRef.current.srcObject = stream;
      const client = createDecartClient({ apiKey: j.apiKey });
      rt.current = await client.realtime.connect(stream, {
        model,
        mirror: "auto",
        initialState: { prompt: { text: prompt(product, color), enhance: false }, image: garmentUrl },
        onRemoteStream: (s) => {
          if (outRef.current) outRef.current.srcObject = s;
        },
      });
      rt.current.on("sessionEnded", () => stop());
      rt.current.on("error", (e) => {
        setError(e.message || FALLBACK);
        stop("error");
        setStage("error");
      });
      const secs = j.seconds ?? 20;
      setLeft(secs);
      setStage("live");
      let l = secs;
      timer.current = setInterval(() => {
        l -= 1;
        setLeft(l);
        if (l <= 0) stop();
      }, 1000);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(/denied|NotAllowed/i.test(msg) ? "Camera permission was blocked. Allow camera access in your browser’s address bar." : msg || FALLBACK);
      stop("error");
      setStage("error");
    }
  }

  // switch garment live without reconnecting
  useEffect(() => {
    if (stage === "live" && rt.current && product) rt.current.set({ prompt: prompt(product, color), image: garmentUrl, enhance: false }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [garmentUrl, color]);

  useEffect(() => () => stop(), []);

  const busy = stage === "connecting" || stage === "live";
  return (
    <div className="container-x grid gap-10 py-10 lg:grid-cols-[1fr_380px]">
      <div className="min-w-0">
        <div className="relative mx-auto aspect-[3/4] w-full max-w-xl overflow-hidden rounded-3xl bg-neutral-900 sm:aspect-video sm:max-w-3xl">
          <video ref={outRef} autoPlay playsInline muted className={cn("absolute inset-0 size-full object-cover", stage !== "live" && "hidden")} />
          <video ref={camRef} autoPlay playsInline muted className={cn("absolute bottom-3 end-3 aspect-[3/4] w-24 rounded-xl border-2 border-white/70 object-cover -scale-x-100 sm:w-32", stage !== "live" && "hidden")} />
          {stage !== "live" && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center text-white">
              <div>
                <Radio className="mx-auto mb-4 opacity-80" size={40} />
                <p className="font-display text-3xl">Live AI Try-On</p>
                <p className="mx-auto mt-2 max-w-sm text-sm text-white/70">AI redraws you wearing the garment, live on camera. Stand back so your whole body is in view.</p>
                {stage === "connecting" ? (
                  <p className="mt-6 flex items-center justify-center gap-2 text-sm"><Loader2 className="animate-spin" size={16} /> Connecting to the AI…</p>
                ) : (
                  <button onClick={start} disabled={!product} className="btn-light mt-6 py-2.5"><Sparkles size={16} /> {stage === "ended" ? "Start again" : "Start Live AI"}</button>
                )}
                {error && <p className="mx-auto mt-4 max-w-sm text-sm text-red-300">{error}</p>}
              </div>
            </div>
          )}
          {stage === "live" && (
            <div className="absolute inset-x-3 top-3 flex items-center justify-between">
              <span className="flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs text-white"><span className="size-2 animate-pulse rounded-full bg-red-500" />{`Live · ${left}s left`}</span>
              <button onClick={() => stop()} className="flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs text-white"><Square size={12} /> Stop</button>
            </div>
          )}
        </div>
      </div>

      <aside className="min-w-0 space-y-6">
        <div>
          <p className="text-xs font-semibold tracking-widest text-muted uppercase">Beta</p>
          <h1 className="mt-1 font-display text-4xl">Live AI Try-On</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">Real-time AI: move, turn and see the real garment on you, live. Pick another product while live and it changes instantly.</p>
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
        {busy && <button onClick={() => stop()} className="btn-light w-full py-2.5">Stop</button>}
        <p className="rounded-2xl bg-cream p-4 text-xs leading-relaxed text-muted">Your camera video is streamed to our AI partner only while Live AI is on, and isn’t stored. Each session lasts a few seconds.</p>
        <div className="flex flex-col gap-2 text-sm">
          <Link href="/try-on/3d" className="underline underline-offset-4">3D try-on (free, on your device)</Link>
          <Link href="/try-on/ai" className="underline underline-offset-4">AI photo try-on (HD)</Link>
        </div>
      </aside>
    </div>
  );
}
