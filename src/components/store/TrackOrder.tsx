"use client";
import { useState } from "react";
import { PackageSearch } from "lucide-react";
import { useStore } from "@/lib/store";
import { OrderDetail } from "./OrderView";
import type { Order } from "@/lib/types";

export function TrackOrder() {
  const orders = useStore((s) => s.orders);
  const [id, setId] = useState("");
  const [contact, setContact] = useState("");
  const [found, setFound] = useState<Order | null>(null);
  const [err, setErr] = useState("");
  return (
    <div className="container-x py-12">
      <div className="mx-auto max-w-xl text-center">
        <PackageSearch className="mx-auto" size={40} strokeWidth={1.3} />
        <h1 className="mt-4 font-display text-4xl md:text-5xl">Track your order</h1>
        <p className="mt-2 text-sm text-muted">Enter your order number and the email or phone used at checkout.</p>
        <form
          className="mt-8 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            const o = orders.find((o) => o.id.toUpperCase() === id.trim().replace("#", "").toUpperCase());
            const c = contact.trim().toLowerCase().replace(/[\s-]/g, "");
            if (o && (o.customerEmail === c || o.address.phone.replace(/[\s-]/g, "") === c)) {
              setFound(o);
              setErr("");
            } else {
              setFound(null);
              setErr("We couldn’t find an order with those details.");
            }
          }}
        >
          <input className="input" placeholder="Order # e.g. LB10240" value={id} onChange={(e) => setId(e.target.value)} aria-label="Order number" />
          <input className="input" placeholder="Email or phone" value={contact} onChange={(e) => setContact(e.target.value)} aria-label="Email or phone" />
          <button className="btn-dark">Track</button>
        </form>
        {err && <p className="mt-3 text-sm text-sale">{err}</p>}
      </div>
      {found && <OrderDetail order={found} />}
    </div>
  );
}
