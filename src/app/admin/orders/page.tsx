"use client";
import { market } from "@/lib/market";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Download, Printer, Search } from "lucide-react";
import { useStore, useUI } from "@/lib/store";
import { Drawer, PageHeader, StatusBadge, Table, exportCsv } from "@/components/admin/ui";
import { PAYMENT_LABEL, STATUS_FLOW, STATUS_LABEL } from "@/lib/data";
import type { Order, OrderStatus, PaymentMethod } from "@/lib/types";
import { GarmentImage } from "@/components/ui/GarmentImage";
import { cn, fmtDateTime, money } from "@/lib/utils";

const TABS: (OrderStatus | "all")[] = ["all", "pending", "confirmed", "packed", "shipped", "out-for-delivery", "delivered", "cancelled", "returned"];

export default function OrdersPage() {
  const s = useStore();
  const notify = useUI((u) => u.notify);
  const sp = useSearchParams();
  const router = useRouter();
  const [tab, setTab] = useState<OrderStatus | "all">("all");
  const [q, setQ] = useState("");
  const [pay, setPay] = useState<PaymentMethod | "">("");
  const [sel, setSel] = useState<string[]>([]);
  const openId = sp.get("open");
  const open = s.orders.find((o) => o.id === openId);
  const list = useMemo(
    () => s.orders.filter((o) => (tab === "all" || o.status === tab) && (!pay || o.payment === pay) && (!q || [o.id, o.address.fullName, o.address.phone, o.customerEmail, o.address.city].join(" ").toLowerCase().includes(q.toLowerCase()))),
    [s.orders, tab, pay, q],
  );
  const bulk = (st: OrderStatus) => {
    sel.forEach((id) => s.setOrderStatus(id, st, "Bulk update"));
    notify(`${sel.length} orders marked ${STATUS_LABEL[st]}`);
    setSel([]);
  };
  return (
    <>
      <PageHeader title="Orders" sub={`${s.orders.length} orders in total`}>
        <button className="btn-light py-2" onClick={() => exportCsv("orders", [["Order", "Date", "Customer", "Phone", "City", "Status", "Payment", "Paid", "Total"], ...list.map((o) => [o.id, o.createdAt, o.address.fullName, o.address.phone, o.address.city, o.status, o.payment, o.paymentStatus, o.total])])}><Download size={15} /> Export CSV</button>
      </PageHeader>
      <div className="no-scrollbar mb-4 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => {
          const n = t === "all" ? s.orders.length : s.orders.filter((o) => o.status === t).length;
          return <button key={t} onClick={() => setTab(t)} className={cn("-mb-px border-b-2 px-3 py-2.5 text-sm whitespace-nowrap", tab === t ? "border-ink font-semibold" : "border-transparent text-muted")}>{t === "all" ? "All" : STATUS_LABEL[t]} <span className="text-xs text-muted">{n}</span></button>;
        })}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-64 flex-1"><Search size={15} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" /><input className="input py-2.5 pl-10" placeholder="Search order #, name, phone, email, city" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="input w-auto py-2.5" value={pay} onChange={(e) => setPay(e.target.value as PaymentMethod)}><option value="">All payments</option>{market().payments.map((k) => <option key={k} value={k}>{PAYMENT_LABEL[k]}</option>)}</select>
        {sel.length > 0 && (
          <div className="flex items-center gap-2 rounded-xl bg-ink px-3 py-1.5 text-sm text-white">
            {sel.length} selected ·
            <select className="rounded-lg bg-white/10 px-2 py-1 text-xs" value="" onChange={(e) => e.target.value && bulk(e.target.value as OrderStatus)}>
              <option value="">Change status…</option>{[...STATUS_FLOW, "cancelled" as const].map((st) => <option key={st} value={st} className="text-ink">{STATUS_LABEL[st]}</option>)}
            </select>
          </div>
        )}
      </div>
      <Table head={[<input key="c" type="checkbox" className="accent-black" checked={sel.length > 0 && sel.length === list.length} onChange={(e) => setSel(e.target.checked ? list.map((o) => o.id) : [])} aria-label="Select all" />, "Order", "Date", "Customer", "Items", "Payment", "Status", "Total"]}>
        {list.map((o) => (
          <tr key={o.id} className="cursor-pointer hover:bg-cream/50" onClick={() => router.replace(`/admin/orders?open=${o.id}`, { scroll: false })}>
            <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}><input type="checkbox" className="accent-black" checked={sel.includes(o.id)} onChange={() => setSel(sel.includes(o.id) ? sel.filter((x) => x !== o.id) : [...sel, o.id])} aria-label={`Select ${o.id}`} /></td>
            <td className="px-4 font-medium">#{o.id}</td>
            <td className="px-4 text-xs whitespace-nowrap text-muted">{fmtDateTime(o.createdAt)}</td>
            <td className="px-4">{o.address.fullName}<p className="text-xs text-muted">{o.address.city}</p></td>
            <td className="px-4 text-xs">{o.lines.reduce((a, l) => a + l.qty, 0)}</td>
            <td className="px-4 text-xs">{PAYMENT_LABEL[o.payment]}<p className={o.paymentStatus === "paid" ? "text-ok" : "text-amber-700"}>{o.paymentStatus}</p></td>
            <td className="px-4"><StatusBadge status={o.status} /></td>
            <td className="px-4 font-medium">{money(o.total)}</td>
          </tr>
        ))}
      </Table>
      {list.length === 0 && <p className="py-10 text-center text-sm text-muted">No orders match.</p>}
      <Drawer open={!!open} onClose={() => router.replace("/admin/orders", { scroll: false })} title={open ? `Order #${open.id}` : ""} wide>
        {open && <OrderPanel order={open} />}
      </Drawer>
    </>
  );
}

function OrderPanel({ order }: { order: Order }) {
  const s = useStore();
  const notify = useUI((u) => u.notify);
  const [note, setNote] = useState("");
  const [courier, setCourier] = useState(order.courier ?? market().couriers[0]);
  const [tracking, setTracking] = useState(order.trackingNo ?? "");
  const next = STATUS_FLOW[STATUS_FLOW.indexOf(order.status) + 1];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <StatusBadge status={order.status} />
        <span className="text-xs text-muted">Placed {fmtDateTime(order.createdAt)}</span>
        <div className="ml-auto flex gap-2">
          {next && <button className="btn-dark py-2" onClick={() => { s.setOrderStatus(order.id, next, note || undefined); setNote(""); notify(`Marked ${STATUS_LABEL[next]}`); }}>Mark {STATUS_LABEL[next].toLowerCase()}</button>}
          <button className="btn-light py-2" onClick={() => print()}><Printer size={14} /> Packing slip</button>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl bg-cream p-4 text-sm">
          <p className="mb-1 font-semibold">Customer</p>
          <p>{order.address.fullName}</p><p className="text-muted">{order.address.email}</p><p className="text-muted">{order.address.phone}</p>
          <p className="mt-2 text-muted">{order.address.address}, {order.address.city}, {order.address.province}</p>
          <a className="mt-2 inline-block text-xs underline" href={`https://wa.me/92${order.address.phone.replace(/^0/, "")}`} target="_blank" rel="noreferrer">WhatsApp customer</a>
        </div>
        <div className="rounded-2xl bg-cream p-4 text-sm">
          <p className="mb-1 font-semibold">Payment</p>
          <p>{PAYMENT_LABEL[order.payment]} · <span className={order.paymentStatus === "paid" ? "text-ok" : "text-amber-700"}>{order.paymentStatus}</span></p>
          <p className="text-muted">Delivery: {order.shippingMethod}</p>
          <div className="mt-3 flex gap-2">
            {order.paymentStatus !== "paid" && <button className="chip bg-white" onClick={() => s.updateOrder(order.id, { paymentStatus: "paid" })}>Mark paid</button>}
            {order.paymentStatus === "paid" && <button className="chip bg-white" onClick={() => { s.updateOrder(order.id, { paymentStatus: "refunded" }); notify("Refund recorded"); }}>Refund</button>}
          </div>
        </div>
      </div>
      <div>
        <p className="mb-2 font-semibold">Items</p>
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {order.lines.map((l, i) => {
            const p = s.products.find((p) => p.id === l.productId);
            return (
              <li key={i} className="flex items-center gap-3 p-3 text-sm">
                <div className="h-14 w-11 overflow-hidden rounded-lg bg-cream">{p && <GarmentImage product={p} color={l.color} />}</div>
                <div className="flex-1"><p>{l.name}</p><p className="text-xs text-muted">{l.color} · {l.size} · {p?.sku}</p></div>
                <p className="text-xs text-muted">{l.qty} × {money(l.price)}</p>
                <p className="w-24 text-right font-medium">{money(l.qty * l.price)}</p>
              </li>
            );
          })}
        </ul>
        <div className="mt-3 space-y-1 text-right text-sm">
          <p>Subtotal {money(order.subtotal)}</p>
          {order.discount > 0 && <p className="text-ok">Discount {order.coupon} -{money(order.discount)}</p>}
          <p>Delivery {money(order.shipping)}</p>
          <p className="text-base font-semibold">Total {money(order.total)}</p>
        </div>
      </div>
      <div className="grid gap-3 rounded-2xl border border-line p-4 md:grid-cols-3">
        <div><label className="label">Courier</label><select className="input py-2" value={courier} onChange={(e) => setCourier(e.target.value)}>{market().couriers.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><label className="label">Tracking #</label><input className="input py-2" value={tracking} onChange={(e) => setTracking(e.target.value)} /></div>
        <button className="btn-light self-end py-2.5" onClick={() => { s.updateOrder(order.id, { courier, trackingNo: tracking }); notify("Shipping info saved"); }}>Save</button>
      </div>
      <div>
        <p className="mb-2 font-semibold">Update status</p>
        <div className="flex flex-wrap gap-2">
          <select className="input w-auto py-2" value={order.status} onChange={(e) => { s.setOrderStatus(order.id, e.target.value as OrderStatus, note || undefined); setNote(""); }}>
            {[...STATUS_FLOW, "cancelled", "returned"].map((st) => <option key={st} value={st}>{STATUS_LABEL[st as OrderStatus]}</option>)}
          </select>
          <input className="input flex-1 py-2" placeholder="Internal note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
      <div>
        <p className="mb-2 font-semibold">History</p>
        <ol className="space-y-2 border-l border-line pl-4 text-sm">
          {[...order.history].reverse().map((h, i) => <li key={i}><b>{STATUS_LABEL[h.status]}</b> <span className="text-xs text-muted">· {fmtDateTime(h.at)}</span>{h.note && <p className="text-xs text-muted">{h.note}</p>}</li>)}
        </ol>
        {order.notes && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs">Customer note: {order.notes}</p>}
      </div>
    </div>
  );
}
