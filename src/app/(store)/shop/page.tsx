import { Suspense } from "react";
import type { Metadata } from "next";
import { ShopView } from "@/components/store/ShopView";

export const metadata: Metadata = { title: "Shop", description: "Shop men's and women's Pakistani clothing: shalwar kameez, unstitched lawn, kurtas, suits, dresses, tees and jeans." };

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="container-x py-24 text-center text-muted">Loading collection…</div>}>
      <ShopView />
    </Suspense>
  );
}
