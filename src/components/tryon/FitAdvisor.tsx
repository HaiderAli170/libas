"use client";
import { Check, Ruler, Sparkles } from "lucide-react";
import type { FitAdvice } from "@/lib/tryon/fit";
import { cn } from "@/lib/utils";

const COPY: Record<FitAdvice["verdict"], [string, string]> = {
  perfect: ["is a perfect fit for you", "text-ok"],
  short: ["will look short on you", "text-amber-700"],
  long: ["will look long on you", "text-amber-700"],
  tight: ["will feel tight on you", "text-amber-700"],
  loose: ["will look loose on you", "text-amber-700"],
};

/** Height + size picker with an animated fit meter and a size recommendation. */
export function FitAdvisor({ sizes, size, onSize, height, onHeight, advice, byLength, measured }: {
  sizes: string[];
  size: string;
  onSize: (s: string) => void;
  height: number;
  onHeight: (h: number) => void;
  advice: FitAdvice | null;
  byLength: boolean;
  measured: boolean;
}) {
  const ends = byLength ? ["Short", "Long"] : ["Tight", "Loose"];
  const pos = advice ? Math.min(92, Math.max(8, 50 + advice.steps * 17)) : 50;
  const [line, tone] = advice ? COPY[advice.verdict] : ["", ""];
  return (
    <div className="space-y-4 rounded-2xl border border-line p-4">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 font-semibold"><Ruler size={16} /> Find your size</p>
        <span className="text-sm tabular-nums ltr-nums">{`${height} cm`}</span>
      </div>
      <input type="range" min={140} max={200} value={height} onChange={(e) => onHeight(+e.target.value)} aria-label="Your height" className="w-full accent-black" />
      <div className="flex flex-wrap gap-2">
        {sizes.map((s) => (
          <button key={s} onClick={() => onSize(s)} className={cn("relative min-w-12 rounded-xl border px-3 py-2 text-sm transition-all duration-300", s === size ? "scale-105 border-ink bg-ink text-white" : "border-line hover:border-ink")}>
            {s}
            {advice?.best === s && (
              <span className="absolute -top-2 -end-2 flex size-5 items-center justify-center rounded-full bg-ok text-white shadow" title="Best fit">
                <span className="absolute inset-0 animate-ping rounded-full bg-ok/60" />
                <Sparkles size={11} className="relative" />
              </span>
            )}
          </button>
        ))}
      </div>
      {advice ? (
        <>
          <div className="relative pt-2" dir="ltr">
            <div className="h-2 rounded-full bg-gradient-to-r from-amber-300 via-emerald-400 to-amber-300" />
            <span className="absolute top-0.5 size-5 -translate-x-1/2 rounded-full border-[3px] border-white bg-ink shadow-md transition-[left] duration-700 ease-[cubic-bezier(.2,.9,.25,1.2)]" style={{ left: `${pos}%` }} />
            <div className="mt-1.5 flex justify-between text-[11px] text-muted"><span>{ends[0]}</span><span>Perfect</span><span>{ends[1]}</span></div>
          </div>
          <div key={`${size}|${advice.best}`} className="animate-[fitIn_.5s_cubic-bezier(.2,.9,.25,1)] rounded-xl bg-cream p-3 text-sm">
            <p className={cn("flex items-center gap-1.5 font-medium", tone)}>{advice.verdict === "perfect" && <Check size={15} />}{`Size ${size} ${line}`}</p>
            {advice.verdict !== "perfect" && (
              <p className="mt-1 text-muted">
                {`Size ${advice.best} suits you better.`}{" "}
                <button onClick={() => onSize(advice.best)} className="font-medium text-ink underline underline-offset-4">{`Switch to ${advice.best}`}</button>
              </p>
            )}
          </div>
        </>
      ) : (
        <p className="text-xs text-muted">{measured ? "Pick a size to see how it fits." : "Start the camera or upload a photo so we can measure your shoulders."}</p>
      )}
      <style>{`@keyframes fitIn{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}`}</style>
    </div>
  );
}
