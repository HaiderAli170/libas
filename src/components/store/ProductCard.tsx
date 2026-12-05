"use client";
import Link from "next/link";
import { useState } from "react";
import { Heart, ScanFace, Plus } from "lucide-react";
import type { Product } from "@/lib/types";
import { GarmentImage } from "@/components/ui/GarmentImage";
import { useStore, useUI } from "@/lib/store";
import { canTryOn } from "@/lib/tryon/can-try-on";
import { cn, money } from "@/lib/utils";
import { Stars } from "@/components/ui/Stars";

export function ProductCard({ product, priority }: { product: Product; priority?: boolean }) {
  const [color, setColor] = useState(product.colors[0].name);
  const [hover, setHover] = useState(false);
  const wish = useStore((s) => s.wishlist.includes(product.id));
  const toggleWishlist = useStore((s) => s.toggleWishlist);
  const addToCart = useStore((s) => s.addToCart);
  const ui = useUI();
  const totalStock = Object.values(product.stock).reduce((a, b) => a + b, 0);
  const off = product.compareAt ? Math.round((1 - product.price / product.compareAt) * 100) : 0;
  void priority;

  return (
    <article className="group relative" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-cream">
        <Link href={`/product/${product.slug}`} aria-label={product.name} className="absolute inset-0">
          <GarmentImage product={product} color={color} className={cn("absolute inset-0 transition-all duration-700 ease-out-expo", hover ? "scale-105 opacity-0" : "opacity-100")} />
          <GarmentImage product={product} color={color} view="flat" className={cn("absolute inset-0 transition-all duration-700 ease-out-expo", hover ? "scale-100 opacity-100" : "scale-110 opacity-0")} />
        </Link>
        <div className="pointer-events-none absolute start-3 top-3 flex flex-col gap-1.5">
          {product.isNew && <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold tracking-widest uppercase">New</span>}
          {off > 0 && <span className="rounded-full bg-sale px-2.5 py-1 text-[10px] font-semibold tracking-widest text-white uppercase">-{off}%</span>}
          {totalStock === 0 && <span className="rounded-full bg-ink px-2.5 py-1 text-[10px] font-semibold tracking-widest text-white uppercase">Sold out</span>}
        </div>
        <button
          aria-label={wish ? "Remove from wishlist" : "Add to wishlist"}
          onClick={() => {
            toggleWishlist(product.id);
            ui.notify(wish ? "Removed from wishlist" : "Saved to wishlist");
          }}
          className="absolute end-3 top-3 grid size-9 place-items-center rounded-full bg-white/90 backdrop-blur transition hover:scale-110"
        >
          <Heart size={16} className={wish ? "fill-sale text-sale" : ""} />
        </button>
        {canTryOn(product) && <button
          onClick={() => ui.set({ tryOn: { productId: product.id, color } })}
          className="absolute end-3 top-14 grid size-9 place-items-center rounded-full bg-white/90 backdrop-blur transition hover:scale-110"
          aria-label="Virtual try-on"
          title="Try it on with your camera"
        >
          <ScanFace size={16} />
        </button>}
        {/* quick add */}
        <div className={cn("absolute inset-x-3 bottom-3 rounded-xl bg-white/95 p-2 shadow-lg backdrop-blur transition-all duration-500 ease-out-expo", hover ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0 max-md:hidden")}>
          <p className="mb-1.5 flex items-center gap-1 px-1 text-[11px] font-medium text-muted"><Plus size={12} /> Quick add</p>
          <div className="flex flex-wrap gap-1">
            {product.sizes.map((s) => (
              <button
                key={s}
                disabled={!product.stock[s]}
                onClick={() => {
                  addToCart(product.id, s, color);
                  ui.notify(`Added ${product.name} (${s})`);
                  ui.set({ cartOpen: true });
                }}
                className="min-w-9 flex-1 rounded-lg border border-line px-2 py-1.5 text-xs font-medium transition hover:bg-ink hover:text-white disabled:line-through disabled:opacity-30"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-3 space-y-1 px-0.5">
        <div className="flex items-center gap-1.5">
          {product.colors.map((c) => (
            <button key={c.name} aria-label={c.name} title={c.name} onClick={() => setColor(c.name)} className={cn("size-4 rounded-full border transition", color === c.name ? "ring-2 ring-ink ring-offset-2" : "border-black/10")} style={{ background: c.hex }} />
          ))}
        </div>
        <Link href={`/product/${product.slug}`} className="line-clamp-1 text-sm font-medium hover:underline">
          {product.name}
        </Link>
        <p className="text-xs text-muted">{product.fabric}</p>
        <div className="flex items-center justify-between">
          <p className="text-sm">
            <span className={cn("font-semibold", product.compareAt && "text-sale")}>{money(product.price)}</span>
            {product.compareAt && <span className="ml-2 text-xs text-muted line-through">{money(product.compareAt)}</span>}
          </p>
          <span className="flex items-center gap-1 text-xs text-muted"><Stars value={product.rating} size={11} /> {product.reviewCount}</span>
        </div>
      </div>
    </article>
  );
}
