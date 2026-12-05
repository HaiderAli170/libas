"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X, TrendingUp } from "lucide-react";
import { useStore, useUI } from "@/lib/store";
import { GarmentImage } from "@/components/ui/GarmentImage";
import { CATEGORY_META } from "@/lib/data";
import { cn, pkr } from "@/lib/utils";
import { searchProducts } from "@/lib/search";

const TRENDING = ["lawn 3 piece", "white kurta", "embroidered", "jeans", "wedding", "khaddar"];

export function SearchOverlay() {
  const ui = useUI();
  const products = useStore((s) => s.products);
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (ui.searchOpen) setTimeout(() => input.current?.focus(), 50);
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") ui.set({ searchOpen: false });
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        ui.set({ searchOpen: true });
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [ui]);
  const results = useMemo(() => (q.trim() ? searchProducts(products, q).slice(0, 8) : []), [q, products]);
  const close = () => ui.set({ searchOpen: false });
  return (
    <div className={cn("fixed inset-0 z-[80]", ui.searchOpen ? "visible" : "invisible")}>
      <div className={cn("absolute inset-0 bg-black/30 backdrop-blur-sm transition", ui.searchOpen ? "opacity-100" : "opacity-0")} onClick={close} />
      <div className={cn("absolute inset-x-0 top-0 max-h-[85vh] overflow-y-auto bg-white shadow-2xl transition-transform duration-500 ease-out-expo", ui.searchOpen ? "translate-y-0" : "-translate-y-full")}>
        <div className="container-x py-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!q.trim()) return;
              close();
              router.push(`/shop?q=${encodeURIComponent(q.trim())}`);
            }}
            className="flex items-center gap-4 border-b-2 border-ink pb-3"
          >
            <Search size={22} />
            <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for products, fabrics, colours…" className="flex-1 bg-transparent font-display text-2xl outline-none md:text-4xl" aria-label="Search" />
            <button type="button" onClick={close} aria-label="Close search"><X /></button>
          </form>
          {!q && (
            <div className="grid gap-8 py-8 md:grid-cols-2">
              <div>
                <p className="eyebrow mb-3 flex items-center gap-2"><TrendingUp size={13} /> Trending searches</p>
                <div className="flex flex-wrap gap-2">{TRENDING.map((t) => <button key={t} onClick={() => setQ(t)} className="chip">{t}</button>)}</div>
              </div>
              <div>
                <p className="eyebrow mb-3">Popular categories</p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(CATEGORY_META).map(([k, v]) => <Link key={k} onClick={close} href={`/shop?category=${k}`} className="chip">{v.label}</Link>)}
                </div>
              </div>
            </div>
          )}
          {q && (
            <div className="py-6">
              <p className="mb-4 text-sm text-muted">{results.length ? `Top results for “${q}”` : `No results for “${q}”. Try “lawn” or “kurta”.`}</p>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-8">
                {results.map((p) => (
                  <Link key={p.id} href={`/product/${p.slug}`} onClick={close} className="group">
                    <div className="aspect-[3/4] overflow-hidden rounded-xl bg-cream"><GarmentImage product={p} className="transition group-hover:scale-105" /></div>
                    <p className="mt-2 line-clamp-1 text-xs font-medium">{p.name}</p>
                    <p className="text-xs text-muted">{pkr(p.price)}</p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
