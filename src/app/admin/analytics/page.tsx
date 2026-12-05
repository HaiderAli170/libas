"use client";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { PageHeader, Stat } from "@/components/admin/ui";
import { AreaChart, BarList, Columns } from "@/components/admin/Charts";
import { byCategory, byCity, byPayment, dailyRevenue, kpis, topProducts, valid } from "@/lib/analytics";
import { STATUS_LABEL } from "@/lib/data";
import { cn, money } from "@/lib/utils";

export default function AnalyticsPage() {
  const s = useStore();
  const [days, setDays] = useState(30);
  const k = kpis(s.orders, days);
  const [now] = useState(() => Date.now());
  const since = now - days * 86400000;
  const range = s.orders.filter((o) => new Date(o.createdAt).getTime() > since);
  const cancelled = range.filter((o) => !valid(o)).length;
  const funnel = (["pending", "confirmed", "packed", "shipped", "out-for-delivery", "delivered"] as const).map((st) => ({ label: STATUS_LABEL[st].replace("Out for delivery", "Out for del."), value: range.filter((o) => o.status === st).length }));
  const units = range.filter(valid).reduce((a, o) => a + o.lines.reduce((x, l) => x + l.qty, 0), 0);
  return (
    <>
      <PageHeader title="Analytics" sub="Sales performance across products, cities and payment methods.">
        <div className="flex rounded-full border border-line bg-white p-1">
          {[7, 30, 60].map((d) => <button key={d} onClick={() => setDays(d)} className={cn("rounded-full px-4 py-1.5 text-xs", days === d && "bg-ink text-white")}>{d} days</button>)}
        </div>
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Net revenue" value={money(k.revenue)} delta={k.revenueDelta} />
        <Stat label="Orders" value={String(k.orders)} delta={k.ordersDelta} />
        <Stat label="Units sold" value={String(units)} />
        <Stat label="Cancellation rate" value={`${range.length ? ((cancelled / range.length) * 100).toFixed(1) : 0}%`} hint={`${cancelled} cancelled or returned`} />
      </div>
      <div className="card mt-4 p-5"><p className="mb-4 font-semibold">Daily revenue</p><AreaChart data={dailyRevenue(s.orders, days)} /></div>
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <div className="card p-5"><p className="mb-4 font-semibold">Revenue by category</p><BarList data={byCategory(range, s.products)} /></div>
        <div className="card p-5"><p className="mb-4 font-semibold">Revenue by city</p><BarList data={byCity(range).slice(0, 8)} /></div>
        <div className="card p-5"><p className="mb-4 font-semibold">Orders by payment method</p><BarList data={byPayment(range)} format={(n) => `${n} orders`} /></div>
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <div className="card p-5"><p className="mb-6 font-semibold">Orders by current status</p><Columns data={funnel} /></div>
        <div className="card p-5">
          <p className="mb-4 font-semibold">Best-selling products</p>
          <table className="w-full text-sm">
            <thead className="text-left text-[11px] text-muted uppercase"><tr><th className="pb-2">Product</th><th>Units</th><th className="text-right">Revenue</th></tr></thead>
            <tbody className="divide-y divide-line">{topProducts(range, s.products).slice(0, 8).map((t) => <tr key={t.product!.id}><td className="py-2">{t.product!.name}</td><td>{t.units}</td><td className="text-right">{money(t.revenue)}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
    </>
  );
}
