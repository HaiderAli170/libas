import { Suspense } from "react";
import type { Metadata } from "next";
import { seedProducts } from "@/lib/data";
import { SA_SEED } from "@/lib/data-sa";

const ALL = [...seedProducts, ...SA_SEED.products];
import { ProductView } from "@/components/store/ProductView";

export function generateStaticParams() {
  return ALL.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = ALL.find((p) => p.slug === slug);
  return p ? { title: p.name, description: p.description } : { title: "Product" };
}

export default function ProductPage() {
  return (
    <Suspense fallback={<div className="container-x py-24 text-center text-muted">Loading…</div>}>
      <ProductView />
    </Suspense>
  );
}
