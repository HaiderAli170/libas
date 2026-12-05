import { Suspense } from "react";
import { Checkout } from "@/components/store/Checkout";
export const metadata = { title: "Checkout" };
export default function Page() {
  return (
    <Suspense fallback={<div className="container-x py-24 text-center text-muted">Loading checkout…</div>}>
      <Checkout />
    </Suspense>
  );
}
