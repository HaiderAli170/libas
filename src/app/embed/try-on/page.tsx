import { Suspense } from "react";
import { EmbedTryOn } from "@/components/tryon/EmbedTryOn";

export const metadata = { title: "Virtual Try-On", robots: { index: false } };

/** Opened inside an iframe by /widget.js on a brand's own website. */
export default function Page() {
  return (
    <Suspense fallback={<div className="grid min-h-screen place-items-center text-sm text-muted">Loading…</div>}>
      <EmbedTryOn />
    </Suspense>
  );
}
