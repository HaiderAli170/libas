"use client";
import Link from "next/link";
import { AlertTriangle, ArrowRight, MessageSquareText } from "lucide-react";
import { useStore } from "@/lib/store";
import { PageHeader, Stat, StatusBadge, Table } from "@/components/admin/ui";
import { AreaChart, BarList } from "@/components/admin/Charts";
import { dailyRevenue, kpis, topProducts } from "@/lib/analytics";
import { GarmentImage } from "@/components/ui/GarmentImage";
import { fmtDateTime, money } from "@/lib/utils";

export default function Dashboard() {
  const s = useStore();
  const k = kpis(s.orders);
  const daily = dailyRevenue(s.orders);
  const top = topProducts(s.orders, s.products).slice(0, 5);
  const low = s.products.flatMap((p) => Object.entries(p.stock).filter(([, n]) => n <= 3).map(([size, n]) => ({ p, size, n }))).slice(0, 6);
  const pendingReviews = s.reviews.filter((r) => !r.approved).length;
  return (
    <>
      <PageHeader title="Good afternoon" sub="Here’s what’s happening in your store over the last 30 days." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Revenue" value={money(k.revenue)} delta={k.revenueDelta} />
        <Stat label="Orders" value={String(k.orders)} delta={k.ordersDelta} />
        <Stat label="Average order value" value={money(k.aov)} delta={k.aovDelta} />
        <Stat label="Customers" value={String(k.customers)} hint={`${s.customers.length} total registered`} />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <div className="card p-5 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between"><p className="font-semibold">Revenue, last 30 days</p><Link href="/admin/analytics" className="text-xs underline">Analytics</Link></div>
          <AreaChart data={daily} />
        </div>
        <div className="card p-5">
          <p className="mb-4 font-semibold">Top products</p>
          <BarList data={top.map((t) => ({ label: t.product!.name, value: t.revenue, sub: `${t.units} sold` }))} />
        </div>
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <div className="mb-3 flex items-center justify-between"><p className="font-semibold">Recent orders</p><Link href="/admin/orders" className="flex items-center gap-1 text-xs underline">All orders <ArrowRight size={12} /></Link></div>
          <Table head={["Order", "Customer", "Date", "Status", "Total"]}>
            {s.orders.slice(0, 7).map((o) => (
              <tr key={o.id} className="hover:bg-cream/50">
                <td className="px-4 py-3 font-medium"><Link href={`/admin/orders?open=${o.id}`}>#{o.id}</Link></td>
                <td className="px-4">{o.address.fullName}<p className="text-xs text-muted">{o.address.city}</p></td>
                <td className="px-4 text-xs text-muted whitespace-nowrap">{fmtDateTime(o.createdAt)}</td>
                <td className="px-4"><StatusBadge status={o.status} /></td>
                <td className="px-4 font-medium">{money(o.total)}</td>
              </tr>
            ))}
          </Table>
        </div>
        <div className="space-y-4">
          <div className="card p-5">
            <p className="mb-3 flex items-center gap-2 font-semibold"><AlertTriangle size={16} className="text-amber-600" /> Low stock</p>
            <ul className="space-y-3">
              {low.map(({ p, size, n }) => (
                <li key={p.id + size} className="flex items-center gap-3 text-sm">
                  <div className="h-12 w-10 overflow-hidden rounded-lg bg-cream"><GarmentImage product={p} /></div>
                  <div className="flex-1"><p className="line-clamp-1">{p.name}</p><p className="text-xs text-muted">Size {size}</p></div>
                  <span className={n === 0 ? "text-xs font-semibold text-sale" : "text-xs font-semibold text-amber-700"}>{n === 0 ? "Out" : `${n} left`}</span>
                </li>
              ))}
            </ul>
            <Link href="/admin/inventory" className="btn-light mt-4 w-full py-2 text-xs">Manage inventory</Link>
          </div>
          <Link href="/admin/reviews" className="card flex items-center gap-3 p-5 text-sm hover:border-ink">
            <MessageSquareText size={18} /> <span className="flex-1"><b>{pendingReviews}</b> reviews awaiting moderation</span> <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </>
  );
}
