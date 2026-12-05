"use client";
import { ArrowRight, Sparkles } from "lucide-react";
import { market } from "@/lib/market";
import { useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { TryOnStudio } from "./TryOnStudio";
import { GarmentImage } from "@/components/ui/GarmentImage";
import { SplitReveal } from "@/components/ui/Motion";
import { canTryOn } from "@/lib/tryon/can-try-on";
import { cn, money } from "@/lib/utils";
import type { Gender } from "@/lib/types";

export function TryOnPage() {
  const products = useStore((s) => s.products).filter((p) => p.active && canTryOn(p));
  const [gender, setGender] = useState<Gender>("women");
  const list = products.filter((p) => p.gender === gender);
  const [pid, setPid] = useState<string>();
  const demo = market().tryOnDemo?.[gender];
  const product = products.find((p) => p.id === pid) ?? list.find((p) => p.slug === demo) ?? list[0];
  const [color, setColor] = useState<string>();
  const c = product?.colors.find((x) => x.name === color)?.name ?? product?.colors[0].name;
  if (!product || !c) return null;
  return (
    <div className="container-x py-12">
      <div className="mb-10 max-w-2xl">
        <p className="eyebrow mb-3">Virtual Fitting Room</p>
        <SplitReveal as="h1" scroll={false} text={"Try before\nyou buy."} className="font-display text-5xl leading-none md:text-7xl" />
        <p className="mt-4 text-muted">Turn on your camera or upload a full-length photo. We track your shoulders and hips and drape the garment on you live, entirely on your device.</p>
        <Link href="/try-on/3d" className="group mt-5 inline-flex items-center gap-3 rounded-full bg-ink py-2 ps-2 pe-5 text-sm text-white">
          <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-ink">New</span>
          Try it in 3D with size advice
          <ArrowRight size={15} className="transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
        </Link>
        <Link href="/try-on/ai" className="group ms-2 mt-5 inline-flex items-center gap-2 rounded-full border border-line py-2 ps-4 pe-5 text-sm hover:border-ink">
          <Sparkles size={15} /> AI photo try-on (HD)
        </Link>
        <Link href="/try-on/live" className="group ms-2 mt-5 inline-flex items-center gap-2 rounded-full border border-line py-2 ps-4 pe-5 text-sm hover:border-ink">
          <span className="size-2 animate-pulse rounded-full bg-red-500" /> Live AI try-on
        </Link>
      </div>
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <TryOnStudio product={product} color={c} onColor={setColor} />
        </div>
        <div className="lg:col-span-7">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex rounded-full border border-line p-1">
              {(["women", "men"] as Gender[]).map((g) => (
                <button key={g} onClick={() => { setGender(g); setPid(undefined); setColor(undefined); }} className={cn("rounded-full px-6 py-2 text-sm capitalize", gender === g && "bg-ink text-white")}>{g}</button>
              ))}
            </div>
            <Link href={`/product/${product.slug}`} className="text-sm underline underline-offset-4">View product details</Link>
          </div>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 xl:grid-cols-5">
            {list.map((p) => (
              <button key={p.id} onClick={() => { setPid(p.id); setColor(undefined); }} className={cn("group text-start")}>
                <div className={cn("aspect-[3/4] overflow-hidden rounded-2xl border-2 bg-cream transition", p.id === product.id ? "border-ink" : "border-transparent group-hover:border-line")}>
                  <GarmentImage product={p} />
                </div>
                <p className="mt-1.5 line-clamp-1 text-xs font-medium">{p.name}</p>
                <p className="text-[11px] text-muted">{money(p.price)}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
