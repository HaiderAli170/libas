"use client";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useStore } from "@/lib/store";
import { ProductCard } from "@/components/store/ProductCard";

export default function WishlistPage() {
  const s = useStore();
  const items = s.wishlist.map((id) => s.products.find((p) => p.id === id)).filter((p) => p !== undefined);
  return (
    <div className="container-x py-12">
      <h1 className="font-display text-4xl md:text-6xl">Wishlist</h1>
      <p className="mt-2 text-sm text-muted">{items.length} saved items</p>
      {items.length === 0 ? (
        <div className="mt-10 rounded-3xl bg-cream p-16 text-center">
          <Heart className="mx-auto text-muted" size={36} strokeWidth={1.2} />
          <p className="mt-4 font-display text-2xl">Nothing saved yet</p>
          <p className="mt-1 text-sm text-muted">Tap the heart on any product to save it here.</p>
          <Link href="/shop" className="btn-dark mt-6">Explore</Link>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">{items.map((p) => <ProductCard key={p.id} product={p} />)}</div>
      )}
    </div>
  );
}
