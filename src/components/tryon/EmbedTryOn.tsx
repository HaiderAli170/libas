"use client";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Camera, Download, ImageUp, Loader2, RotateCcw, ShieldCheck, Sparkles, Wand2, X } from "lucide-react";
import { AI_STEPS, runAiTryOn, shrinkDataUrl, shrinkImage } from "@/lib/tryon/ai-client";
import { cn } from "@/lib/utils";

type Stage = "photo" | "camera" | "ready" | "busy" | "done";

/** The try-on popup brands get through /widget.js: their product, the shopper's photo, AI result. */
export function EmbedTryOn() {
  const q = useSearchParams();
  const key = q.get("key") ?? "";
  const image = q.get("image") ?? "";
  const name = q.get("name") || "This item";
  const kind = q.get("kind") || "outfit";
  const accent = /^#[0-9a-f]{3,8}$/i.test(q.get("accent") ?? "") ? q.get("accent")! : "#111111";
  const [stage, setStage] = useState<Stage>("photo");
  const [photo, setPhoto] = useState<string>();
  const [result, setResult] = useState<string>();
  const [error, setError] = useState("");
  const [consent, setConsent] = useState(false);
  const [step, setStep] = useState(0);
  const [split, setSplit] = useState(50);
  const [count, setCount] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const close = () => window.parent?.postMessage({ type: "libaas:close" }, "*");
  const stopCam = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };
  useEffect(() => () => stopCam(), []);
  useEffect(() => {
    if (stage !== "busy") return;
    const t = setInterval(() => setStep((s) => Math.min(AI_STEPS.length - 1, s + 1)), 3500);
    return () => clearInterval(t);
  }, [stage]);

  async function onFile(f?: File) {
    if (!f) return;
    setError("");
    setPhoto((await shrinkImage(f)).url);
    setResult(undefined);
    setStage("ready");
  }

  async function openCamera() {
    setError("");
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 } }, audio: false });
      streamRef.current = s;
      setStage("camera");
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          videoRef.current.play();
        }
      });
    } catch {
      setError("Camera not available. Please upload a photo instead.");
    }
  }

  function snap() {
    let n = 3;
    setCount(n);
    const t = setInterval(async () => {
      n -= 1;
      setCount(n);
      if (n > 0) return;
      clearInterval(t);
      const v = videoRef.current!;
      const c = document.createElement("canvas");
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      const g = c.getContext("2d")!;
      g.translate(c.width, 0);
      g.scale(-1, 1);
      g.drawImage(v, 0, 0);
      stopCam();
      setPhoto((await shrinkDataUrl(c.toDataURL("image/jpeg", 0.92))).url);
      setStage("ready");
    }, 1000);
  }

  async function create() {
    if (!photo) return;
    setStage("busy");
    setStep(0);
    setError("");
    try {
      setResult(await runAiTryOn({ person: photo, garmentUrl: image, name, kind, key }));
      setSplit(50);
      setStage("done");
    } catch (e) {
      setError((e as Error).message);
      setStage("ready");
    }
  }

  function save() {
    const a = document.createElement("a");
    a.href = result!;
    a.download = "my-try-on.png";
    a.click();
  }

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {image && <img src={image} alt="" className="h-12 w-10 rounded-lg object-cover" />}
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold tracking-widest text-muted uppercase">Virtual try-on</p>
          <p className="truncate text-sm font-semibold">{name}</p>
        </div>
        <button onClick={close} aria-label="Close" className="grid size-9 place-items-center rounded-full hover:bg-cream"><X size={18} /></button>
      </header>

      <main className="flex flex-1 flex-col gap-4 p-4">
        <div className="relative mx-auto aspect-[3/4] w-full max-w-md overflow-hidden rounded-2xl bg-cream">
          {stage === "photo" && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center">
              <div>
                <Sparkles className="mx-auto mb-3" size={28} style={{ color: accent }} />
                <p className="font-display text-2xl">See it on you</p>
                <p className="mx-auto mt-2 max-w-xs text-sm text-muted">Take or upload a full-length photo, standing and facing the camera.</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button onClick={openCamera} className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-medium text-white" style={{ background: accent }}><Camera size={16} /> Take a photo</button>
                  <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-5 py-3 text-sm font-medium"><ImageUp size={16} /> Upload</button>
                </div>
              </div>
            </div>
          )}
          {stage === "camera" && (
            <>
              <video ref={videoRef} playsInline muted className="size-full -scale-x-100 object-cover" />
              {count > 0 && <span key={count} className="absolute inset-0 grid animate-[pop_.9s_ease-out] place-items-center font-display text-8xl text-white drop-shadow-lg">{count}</span>}
              <button onClick={snap} disabled={count > 0} aria-label="Take photo" className="absolute bottom-5 left-1/2 size-16 -translate-x-1/2 rounded-full border-4 border-white bg-white/30 backdrop-blur" />
              <style>{`@keyframes pop{from{opacity:0;transform:scale(1.6)}to{opacity:1;transform:scale(1)}}`}</style>
            </>
          )}
          {photo && (stage === "ready" || stage === "busy") && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="Your photo" className={cn("size-full object-cover transition duration-700", stage === "busy" && "scale-[1.02] blur-[2px] brightness-90")} />
          )}
          {stage === "done" && result && photo && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={result} alt="You wearing it" className="size-full object-cover" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo} alt="" className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }} />
              <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow" style={{ left: `${split}%` }} />
              <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(+e.target.value)} aria-label="Compare before and after" className="absolute inset-x-6 bottom-4 accent-white" dir="ltr" />
            </>
          )}
          {stage === "busy" && (
            <div className="absolute inset-0 grid place-items-center bg-black/25">
              <div className="rounded-2xl bg-white/90 px-6 py-5 text-center shadow-2xl backdrop-blur">
                <Sparkles className="mx-auto mb-2 animate-pulse" size={22} style={{ color: accent }} />
                <p key={step} className="text-sm font-medium">{AI_STEPS[step]}</p>
                <div className="mx-auto mt-3 h-1 w-40 overflow-hidden rounded-full bg-line"><div className="h-full animate-[aiBar_14s_linear_forwards] rounded-full" style={{ background: accent }} /></div>
              </div>
              <style>{`@keyframes aiBar{from{width:4%}to{width:96%}}`}</style>
            </div>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        {error && <p className="text-center text-sm text-sale">{error}</p>}

        {(stage === "ready" || stage === "busy") && (
          <div className="mx-auto w-full max-w-md space-y-3">
            <label className="flex items-start gap-3 rounded-xl bg-cream p-3 text-xs leading-relaxed text-muted">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-black" />
              <span><ShieldCheck size={13} className="me-1 inline" />I agree that my photo is sent to Google Gemini to create this picture. It isn’t stored.</span>
            </label>
            <button onClick={create} disabled={!consent || stage === "busy"} className="flex w-full items-center justify-center gap-2 rounded-full py-4 text-sm font-semibold text-white disabled:opacity-40" style={{ background: accent }}>
              {stage === "busy" ? <><Loader2 size={16} className="animate-spin" /> Creating your look…</> : <><Wand2 size={16} /> Create my look</>}
            </button>
            <button onClick={() => { setPhoto(undefined); setStage("photo"); }} className="w-full text-center text-sm text-muted underline underline-offset-4">Use a different photo</button>
          </div>
        )}
        {stage === "done" && (
          <div className="mx-auto grid w-full max-w-md grid-cols-3 gap-2">
            <button onClick={save} className="inline-flex items-center justify-center gap-1.5 rounded-full border border-line py-3 text-sm"><Download size={15} /> Save</button>
            <button onClick={() => { setPhoto(undefined); setResult(undefined); setStage("photo"); }} className="inline-flex items-center justify-center gap-1.5 rounded-full border border-line py-3 text-sm"><RotateCcw size={15} /> New photo</button>
            <button onClick={close} className="rounded-full py-3 text-sm font-semibold text-white" style={{ background: accent }}>Done</button>
          </div>
        )}
      </main>
      <footer className="py-3 text-center text-[11px] text-muted">Powered by <a href="/" target="_blank" rel="noreferrer" className="font-semibold text-ink">LIBAAS Try-On</a></footer>
    </div>
  );
}
