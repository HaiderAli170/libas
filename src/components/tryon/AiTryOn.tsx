"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Download, ImageUp, Loader2, ShieldCheck, Sparkles, Wand2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { market } from "@/lib/market";
import { CATEGORY_META } from "@/lib/data";
import { imagePose } from "@/lib/tryon/vision";
import { adviseSize, lengthSized, ratioFromPose } from "@/lib/tryon/fit";
import { cn, money } from "@/lib/utils";
import type { Gender } from "@/lib/types";
import { FitAdvisor } from "./FitAdvisor";

const ERRORS: Record<string, string> = {
  not_configured: "AI try-on isn’t switched on yet. The store owner needs to add a Gemini API key.",
  rate_limited: "You’ve made a lot of try-ons this hour. Please try again a little later.",
  garment_unavailable: "We couldn’t load this product’s photo. Try another product.",
  bad_request: "That photo couldn’t be used. Try a JPG or PNG under 5 MB.",
  timeout: "The AI took too long. Please try again.",
};
const STEPS = ["Reading your pose…", "Matching the fabric and embroidery…", "Draping the garment…", "Adding light and shadows…"];

/** Downscale a photo to ≤1024 px JPEG so uploads are quick and cheap. */
function shrink(file: File): Promise<{ url: string; img: HTMLImageElement }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      const url = c.toDataURL("image/jpeg", 0.9);
      const out = new Image();
      out.onload = () => resolve({ url, img: out });
      out.src = url;
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/** Image-based AI try-on: the shopper's photo + a product → Gemini → a photo of them wearing it. */
export function AiTryOn() {
  const all = useStore((s) => s.products);
  const [gender, setGender] = useState<Gender>("men");
  const list = all.filter((p) => p.active && p.gender === gender && p.images?.length);
  const [pid, setPid] = useState<string>();
  const demo = market().tryOnDemo?.[gender];
  const product = list.find((p) => p.id === pid) ?? list.find((p) => p.slug === demo) ?? list[0];
  const [colorPick, setColor] = useState<string>();
  const color = product?.colors.find((c) => c.name === colorPick)?.name ?? product?.colors[0]?.name ?? "";
  const [photo, setPhoto] = useState<string>();
  const [ratio, setRatio] = useState<number | null>(null);
  const [height, setHeight] = useState(172);
  const [sizePick, setSize] = useState<string>();
  const sizes = product?.sizes ?? [];
  const size = sizePick && sizes.includes(sizePick) ? sizePick : sizes[Math.floor((sizes.length - 1) / 2)] ?? "";
  const advice = product ? adviseSize(product, size, height, ratio) : null;
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<string>();
  const [error, setError] = useState("");
  const [split, setSplit] = useState(50);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setStep((s) => Math.min(STEPS.length - 1, s + 1)), 3500);
    return () => clearInterval(t);
  }, [busy]);

  async function onFile(f?: File) {
    if (!f) return;
    setError("");
    setResult(undefined);
    const { url, img } = await shrink(f);
    setPhoto(url);
    try {
      const res = (await imagePose()).detect(img);
      setRatio(res.worldLandmarks?.[0] && res.landmarks?.[0] ? ratioFromPose(res.worldLandmarks[0], res.landmarks[0]) : null);
      if (!res.landmarks?.[0]) setError("We couldn’t see a person clearly. A full-length photo, standing and facing the camera, works best.");
    } catch {
      setRatio(null);
    }
  }

  async function generate() {
    if (!product || !photo) return;
    setBusy(true);
    setStep(0);
    setError("");
    setResult(undefined);
    try {
      const r = await fetch("/api/tryon/ai", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          person: photo,
          garmentUrl: product.images![product.tryOnImage ?? 0] ?? product.images![0],
          name: product.name,
          kind: CATEGORY_META[product.category].label.toLowerCase(),
          color,
          size,
          fit: advice?.verdict,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (j.image) {
        setResult(j.image);
        setSplit(50);
      } else setError(ERRORS[j.error] ?? "The AI couldn’t create the image this time. Please try again or use another photo.");
    } catch {
      setError("Network error. Please check your connection and try again.");
    }
    setBusy(false);
  }

  function save() {
    const a = document.createElement("a");
    a.href = result!;
    a.download = `libaas-${product?.slug ?? "try-on"}.png`;
    a.click();
  }

  return (
    <div className="container-x grid gap-10 py-10 lg:grid-cols-[1fr_400px]">
      <div className="min-w-0">
        <div className="relative mx-auto aspect-[3/4] w-full max-w-xl overflow-hidden rounded-3xl bg-cream">
          {!photo && (
            <button onClick={() => fileRef.current?.click()} className="absolute inset-0 grid place-items-center p-8 text-center">
              <div>
                <span className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-ink text-white"><ImageUp size={26} /></span>
                <p className="font-display text-3xl">Upload your photo</p>
                <p className="mx-auto mt-2 max-w-xs text-sm text-muted">A full-length photo, standing and facing the camera, in good light.</p>
              </div>
            </button>
          )}
          {photo && !result && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="Your photo" className={cn("size-full object-cover transition duration-700", busy && "scale-[1.02] blur-[2px] brightness-90")} />
          )}
          {photo && result && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={result} alt="You wearing the garment" className="size-full object-cover" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo} alt="" className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }} />
              <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow" style={{ left: `${split}%` }} />
              <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(+e.target.value)} aria-label="Compare before and after" className="absolute inset-x-6 bottom-5 accent-white" dir="ltr" />
              <span className="absolute top-4 left-4 rounded-full bg-black/55 px-3 py-1 text-xs text-white" dir="ltr">Before</span>
              <span className="absolute top-4 right-4 rounded-full bg-black/55 px-3 py-1 text-xs text-white" dir="ltr">After</span>
            </>
          )}
          {busy && (
            <div className="absolute inset-0 grid place-items-center bg-black/25">
              <div className="overflow-hidden rounded-2xl bg-white/90 px-6 py-5 text-center shadow-2xl backdrop-blur">
                <Sparkles className="mx-auto mb-2 animate-pulse" size={22} />
                <p key={step} className="animate-[fitIn_.5s_ease-out] text-sm font-medium">{STEPS[step]}</p>
                <div className="mx-auto mt-3 h-1 w-40 overflow-hidden rounded-full bg-line">
                  <div className="h-full animate-[aiBar_14s_linear_forwards] rounded-full bg-ink" />
                </div>
              </div>
              <style>{`@keyframes aiBar{from{width:4%}to{width:96%}}@keyframes fitIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}`}</style>
            </div>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        {photo && (
          <div className="mx-auto mt-4 flex max-w-xl flex-wrap justify-center gap-3">
            <button onClick={() => fileRef.current?.click()} className="btn-light py-2.5"><ImageUp size={16} /> Change photo</button>
            {result && <button onClick={save} className="btn-light py-2.5"><Download size={16} /> Save picture</button>}
          </div>
        )}
        {error && <p className="mx-auto mt-4 max-w-xl text-center text-sm text-sale">{error}</p>}
      </div>

      <aside className="min-w-0 space-y-6">
        <div>
          <p className="text-xs font-semibold tracking-widest text-muted uppercase">AI · HD</p>
          <h1 className="mt-1 font-display text-4xl">AI Photo Try-On</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">Upload a photo of yourself and our AI dresses you in the garment you choose: a realistic picture in about 15 seconds.</p>
        </div>
        <div className="flex gap-2">
          {(["men", "women"] as Gender[]).map((g) => (
            <button key={g} onClick={() => { setGender(g); setPid(undefined); setColor(undefined); setHeight(g === "men" ? 172 : 160); setResult(undefined); }} className={cn("chip", gender === g && "bg-ink text-white")}>{g === "men" ? "Men" : "Women"}</button>
          ))}
        </div>
        {product && (
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={product.images![0]} alt="" className="h-20 w-16 rounded-xl object-cover" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{product.name}</p>
              <p className="text-sm text-muted">{money(product.price)}</p>
              <div className="mt-2 flex gap-2">
                {product.colors.map((c) => (
                  <button key={c.name} onClick={() => setColor(c.name)} aria-label={c.name} title={c.name} className={cn("size-6 rounded-full border border-line ring-offset-2", color === c.name && "ring-2 ring-ink")} style={{ background: c.hex }} />
                ))}
              </div>
            </div>
          </div>
        )}
        <div className="grid grid-cols-5 gap-2">
          {list.slice(0, 15).map((p) => (
            <button key={p.id} onClick={() => { setPid(p.id); setColor(undefined); setResult(undefined); }} aria-label={p.name} className={cn("aspect-[3/4] overflow-hidden rounded-lg border-2", p.id === product?.id ? "border-ink" : "border-transparent")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.images![0]} alt="" className="size-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
        {product && sizes.length > 1 && <FitAdvisor sizes={sizes} size={size} onSize={setSize} height={height} onHeight={setHeight} advice={advice} byLength={lengthSized(product)} measured={ratio !== null} />}
        <label className="flex items-start gap-3 rounded-2xl bg-cream p-4 text-xs leading-relaxed text-muted">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-black" />
          <span><ShieldCheck size={13} className="me-1 inline" />I agree that my photo is sent to Google Gemini to create this picture. LIBAAS doesn’t store it.</span>
        </label>
        <button onClick={generate} disabled={!photo || !consent || busy || !product} className="btn-dark w-full py-4 disabled:opacity-40">
          {busy ? <><Loader2 size={16} className="animate-spin" /> Creating your look…</> : <><Wand2 size={16} /> {result ? "Try again" : "Create my look"}</>}
        </button>
        {product && <Link href={`/product/${product.slug}`} className="block text-center text-sm underline underline-offset-4">View product and add to bag</Link>}
        <Link href="/try-on" className="block text-center text-sm text-muted underline underline-offset-4">Prefer live? Use the real-time camera try-on</Link>
      </aside>
    </div>
  );
}
