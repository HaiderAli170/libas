"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { CheckCircle2, Printer } from "lucide-react";
import { useStore } from "@/lib/store";
import { PAYMENT_LABEL, STATUS_LABEL } from "@/lib/data";
import { OrderTimeline } from "./OrderTimeline";
import { GarmentImage } from "@/components/ui/GarmentImage";
import { fmtDateTime, money } from "@/lib/utils";
import type { Order } from "@/lib/types";

export function OrderView() {
  const { id } = useParams<{ id: string }>();
  const sp = useSearchParams();
  const order = useStore((s) => s.orders.find((o) => o.id === id));
  const hydrated = useStore((s) => s.hydrated);
  const updateOrder = useStore((s) => s.updateOrder);
  useEffect(() => {
    if (order && sp.get("paid") && order.paymentStatus !== "paid") updateOrder(order.id, { paymentStatus: "paid" });
  }, [order, sp, updateOrder]);
  if (!order) return <div className="container-x py-32 text-center text-muted">{hydrated ? <>Order not found. <Link href="/track" className="underline">Track an order</Link></> : "Loading…"}</div>;
  return <OrderDetail order={order} isNew={!!sp.get("new") || !!sp.get("paid")} />;
}

export function OrderDetail({ order, isNew }: { order: Order; isNew?: boolean }) {
  const products = useStore((s) => s.products);
  const cancelOrder = useStore((s) => s.cancelOrder);
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    if (!isNew) return;
    gsap.from(".ok-icon", { scale: 0, rotate: -90, duration: 1, ease: "back.out(2)" });
    gsap.from(".ok-in", { y: 20, opacity: 0, stagger: 0.08, delay: 0.3 });
    const dots = gsap.utils.toArray<HTMLElement>(".confetti");
    dots.forEach((d) => gsap.fromTo(d, { x: 0, y: 0, opacity: 1 }, { x: gsap.utils.random(-260, 260), y: gsap.utils.random(-180, 160), rotate: gsap.utils.random(-360, 360), opacity: 0, duration: gsap.utils.random(1.2, 2), ease: "power3.out" }));
  }, { scope: ref });
  return (
    <div ref={ref} className="container-x max-w-5xl py-12">
      {isNew && (
        <div className="relative mb-10 rounded-3xl bg-cream p-10 text-center">
          <div className="pointer-events-none absolute top-16 left-1/2">{Array.from({ length: 28 }, (_, i) => <span key={i} className="confetti absolute size-2 rounded-sm" style={{ background: ["#111", "#a8834a", "#e3c27a", "#1f7a4d"][i % 4] }} />)}</div>
          <CheckCircle2 className="ok-icon mx-auto text-ok" size={56} strokeWidth={1.5} />
          <h1 className="ok-in mt-4 font-display text-4xl">Thank you, {order.address.fullName.split(" ")[0]}!</h1>
          <p className="ok-in mt-2 text-muted">Your order <b className="text-ink">#{order.id}</b> has been placed. A confirmation has been sent to {order.address.email}{order.payment === "cod" && " and our team may call you to confirm"}.</p>
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Order #{order.id}</p>
          <h2 className="mt-1 font-display text-3xl">{STATUS_LABEL[order.status]}</h2>
          <p className="text-sm text-muted">Placed {fmtDateTime(order.createdAt)}{order.trackingNo && ` · ${order.courier} tracking ${order.trackingNo}`}</p>
        </div>
        <div className="flex gap-2">
          {["pending", "confirmed"].includes(order.status) && <button onClick={() => confirm("Cancel this order?") && cancelOrder(order.id)} className="btn-light py-2 text-sale">Cancel order</button>}
          <button onClick={() => print()} className="btn-light py-2"><Printer size={15} /> Invoice</button>
        </div>
      </div>
      <div className="card mt-8 p-6"><OrderTimeline order={order} /></div>
      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <div className="card p-6 md:col-span-2">
          <p className="mb-4 font-semibold">Items</p>
          <ul className="divide-y divide-line">
            {order.lines.map((l, i) => {
              const p = products.find((p) => p.id === l.productId);
              return (
                <li key={i} className="flex items-center gap-4 py-3">
                  <div className="h-20 w-16 overflow-hidden rounded-xl bg-cream">{p && <GarmentImage product={p} color={l.color} />}</div>
                  <div className="flex-1 text-sm">{p ? <Link href={`/product/${p.slug}`} className="font-medium hover:underline">{l.name}</Link> : l.name}<p className="text-xs text-muted">{l.color} · {l.size} · Qty {l.qty}</p></div>
                  <p className="text-sm">{money(l.price * l.qty)}</p>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
            {order.discount > 0 && <div className="flex justify-between text-ok"><span>Discount {order.coupon && `(${order.coupon})`}</span><span>-{money(order.discount)}</span></div>}
            <div className="flex justify-between"><span>Delivery</span><span>{order.shipping ? money(order.shipping) : "Free"}</span></div>
            <div className="flex justify-between pt-2 text-base font-semibold"><span>Total</span><span>{money(order.total)}</span></div>
          </div>
        </div>
        <div className="space-y-6">
          <div className="card p-6 text-sm">
            <p className="mb-2 font-semibold">Delivery address</p>
            <p>{order.address.fullName}</p><p className="text-muted">{order.address.address}, {order.address.city}, {order.address.province}</p><p className="text-muted">{order.address.phone}</p>
          </div>
          <div className="card p-6 text-sm">
            <p className="mb-2 font-semibold">Payment</p>
            <p>{PAYMENT_LABEL[order.payment]}</p>
            <p className={order.paymentStatus === "paid" ? "text-ok" : "text-muted"}>{order.paymentStatus === "paid" ? "Paid" : order.paymentStatus === "refunded" ? "Refunded" : order.payment === "cod" ? "Pay on delivery" : "Awaiting payment"}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
