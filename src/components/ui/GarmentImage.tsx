"use client";
import { useMemo, useState } from "react";
import { garmentSvg, svgDataUri, type GarmentOpts } from "@/lib/garment";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Shows the product's real photo for the requested view (front / alternate / detail).
 * Falls back to generated garment artwork when a product has no photos or a photo fails to load.
 * The "tryon" view is always the generated cut-out garment, since it is drawn over the camera feed.
 */
export function GarmentImage({ product, color, view = "front", className, alt, bg }: { product: Product; color?: string; view?: GarmentOpts["view"]; className?: string; alt?: string; bg?: string }) {
  const c = product.colors.find((c) => c.name === color) ?? product.colors[0];
  const idx = view === "front" ? 0 : view === "flat" ? 1 : 2;
  const photo = view === "tryon" ? undefined : (product.images?.[idx] ?? product.images?.[0]);
  const [failed, setFailed] = useState<string | null>(null);
  const art = useMemo(() => svgDataUri(garmentSvg(product, c, { view, bg })), [product, c, view, bg]);
  const usePhoto = photo && failed !== photo;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={usePhoto ? photo : art}
      alt={alt ?? `${product.name} in ${c.name}`}
      className={cn("h-full w-full", usePhoto ? "object-cover object-[50%_22%]" : view === "tryon" ? "object-contain" : "object-cover", className)}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => photo && setFailed(photo)}
    />
  );
}
