"use client";
import { useEffect } from "react";
import { X, ScanFace } from "lucide-react";
import Link from "next/link";
import { useStore, useUI } from "@/lib/store";
import { TryOnStudio } from "./TryOnStudio";
import { canTryOn } from "@/lib/tryon/can-try-on";
import { cn } from "@/lib/utils";

/** Side panel that slides in from the right when a shopper taps "Try it on". */
export function TryOnPanel() {
  const ui = useUI();
  const products = useStore((s) => s.products);
  const t = ui.tryOn;
  const product = t ? products.find((p) => p.id === t.productId) : undefined;
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && ui.set({ tryOn: undefined });
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [ui]);
  const open = !!product;
  const picker = product ? products.filter((p) => p.gender === product.gender && p.active && canTryOn(p)).slice(0, 14) : [];
  return (
    <div className={cn("fixed inset-0 z-[75] overflow-hidden", open ? "visible" : "invisible")}>
      <div className={cn("absolute inset-0 bg-black/30 transition duration-500", open ? "opacity-100" : "opacity-0")} onClick={() => ui.set({ tryOn: undefined })} />
      <aside role="dialog" aria-label="Virtual try-on" className={cn("absolute inset-y-0 end-0 flex w-full max-w-[520px] flex-col bg-white shadow-2xl transition-transform duration-700 ease-out-expo", open ? "translate-x-0" : "translate-x-full rtl:-translate-x-full")}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <p className="flex items-center gap-2 font-display text-xl"><ScanFace size={20} /> Virtual Try-On</p>
          <div className="flex items-center gap-2">
            <Link href="/try-on" onClick={() => ui.set({ tryOn: undefined })} className="text-xs underline underline-offset-4">Open studio</Link>
            <button onClick={() => ui.set({ tryOn: undefined })} aria-label="Close try-on" className="grid size-9 place-items-center rounded-full hover:bg-cream"><X size={18} /></button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-5">
          {product && !canTryOn(product) && <p className="rounded-2xl bg-cream p-6 text-center text-sm text-muted">This item is an accessory, so it can’t be tried on with the camera yet.</p>}
          {product && t && canTryOn(product) && (
            <TryOnStudio
              key={open ? "open" : "closed"}
              product={product}
              color={t.color}
              onColor={(c) => ui.set({ tryOn: { productId: product.id, color: c } })}
              onProduct={(p) => ui.set({ tryOn: { productId: p.id, color: p.colors[0].name } })}
              picker={picker}
            />
          )}
        </div>
      </aside>
    </div>
  );
}
