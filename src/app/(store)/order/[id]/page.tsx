import { Suspense } from "react";
import { OrderView } from "@/components/store/OrderView";
export const metadata = { title: "Your order" };
export default function Page() {
  return (
    <Suspense fallback={<div className="container-x py-24 text-center text-muted">Loading order…</div>}>
      <OrderView />
    </Suspense>
  );
}
