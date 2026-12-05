"use client";
import { useState } from "react";
import { Download, Search } from "lucide-react";
import { useStore } from "@/lib/store";
import { PageHeader, Stat, Table, exportCsv } from "@/components/admin/ui";
import { GarmentImage } from "@/components/ui/GarmentImage";
import { cn, money } from "@/lib/utils";

export default function InventoryPage() {
  const s = useStore();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "low" | "out">("all");
  const units = s.products.reduce((a, p) => a + Object.values(p.stock).reduce((x, y) => x + y, 0), 0);
  const value = s.products.reduce((a, p) => a + Object.values(p.stock).reduce((x, y) => x + y, 0) * p.price, 0);
  const lowCount = s.products.filter((p) => Object.values(p.stock).some((n) => n > 0 && n <= 3)).length;
  const outCount = s.products.filter((p) => Object.values(p.stock).some((n) => n === 0)).length;
  const list = s.products.filter((p) => (!q || (p.name + p.sku).toLowerCase().includes(q.toLowerCase())) && (filter === "all" || (filter === "low" ? Object.values(p.stock).some((n) => n > 0 && n <= 3) : Object.values(p.stock).some((n) => n === 0))));
  return (
    <>
      <PageHeader title="Inventory" sub="Adjust stock per size. Changes save instantly.">
        <button className="btn-light py-2" onClick={() => exportCsv("inventory", [["SKU", "Product", "Size", "Stock"], ...s.products.flatMap((p) => p.sizes.map((sz) => [p.sku, p.name, sz, p.stock[sz] ?? 0]))])}><Download size={15} /> Export</button>
      </PageHeader>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Units in stock" value={units.toLocaleString()} />
        <Stat label="Stock value (retail)" value={money(value)} />
        <Stat label="Products with low sizes" value={String(lowCount)} hint="3 or fewer units" />
        <Stat label="Products with sold-out sizes" value={String(outCount)} />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-60 flex-1"><Search size={15} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" /><input className="input py-2.5 pl-10" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {(["all", "low", "out"] as const).map((f) => <button key={f} onClick={() => setFilter(f)} className={cn("chip", filter === f && "border-ink bg-ink text-white")}>{f === "all" ? "All" : f === "low" ? "Low stock" : "Sold out sizes"}</button>)}
      </div>
      <Table head={["Product", "Stock by size", "Total"]}>
        {list.map((p) => (
          <tr key={p.id}>
            <td className="px-4 py-2.5"><div className="flex items-center gap-3"><div className="h-12 w-10 overflow-hidden rounded-lg bg-cream"><GarmentImage product={p} /></div><div><p className="font-medium">{p.name}</p><p className="text-xs text-muted">{p.sku}</p></div></div></td>
            <td className="px-4">
              <div className="flex flex-wrap gap-2">
                {p.sizes.map((sz) => {
                  const n = p.stock[sz] ?? 0;
                  return (
                    <label key={sz} className={cn("flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs", n === 0 ? "border-red-200 bg-red-50" : n <= 3 ? "border-amber-200 bg-amber-50" : "border-line")}>
                      <b>{sz}</b>
                      <input type="number" min={0} value={n} onChange={(e) => s.setStock(p.id, sz, +e.target.value)} className="w-12 bg-transparent text-right outline-none" aria-label={`${p.name} size ${sz} stock`} />
                    </label>
                  );
                })}
              </div>
            </td>
            <td className="px-4 font-medium">{Object.values(p.stock).reduce((a, b) => a + b, 0)}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
