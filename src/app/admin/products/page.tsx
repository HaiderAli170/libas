"use client";
import { useMemo, useState } from "react";
import { Copy, Download, Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useStore, useUI } from "@/lib/store";
import { Drawer, PageHeader, Table, exportCsv } from "@/components/admin/ui";
import { ProductEditor } from "@/components/admin/ProductEditor";
import { CATEGORY_META, marketCategories } from "@/lib/data";
import type { Product } from "@/lib/types";
import { GarmentImage } from "@/components/ui/GarmentImage";
import { cn, money } from "@/lib/utils";

export default function ProductsPage() {
  const s = useStore();
  const notify = useUI((u) => u.notify);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [gender, setGender] = useState("");
  const [status, setStatus] = useState("");
  const [edit, setEdit] = useState<Product | "new" | null>(null);
  const list = useMemo(() => s.products.filter((p) => (!q || (p.name + p.sku).toLowerCase().includes(q.toLowerCase())) && (!cat || p.category === cat) && (!gender || p.gender === gender) && (!status || (status === "active") === p.active)), [s.products, q, cat, gender, status]);
  return (
    <>
      <PageHeader title="Products" sub={`${s.products.length} products · ${s.products.filter((p) => p.active).length} active`}>
        <button className="btn-light py-2" onClick={() => exportCsv("products", [["SKU", "Name", "Gender", "Category", "Price", "Compare at", "Stock", "Active"], ...list.map((p) => [p.sku, p.name, p.gender, p.category, p.price, p.compareAt ?? "", Object.values(p.stock).reduce((a, b) => a + b, 0), p.active ? "yes" : "no"])])}><Download size={15} /> Export</button>
        <button className="btn-dark py-2" onClick={() => setEdit("new")}><Plus size={15} /> Add product</button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-60 flex-1"><Search size={15} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" /><input className="input py-2.5 pl-10" placeholder="Search name or SKU" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="input w-auto py-2.5" value={gender} onChange={(e) => setGender(e.target.value)}><option value="">All genders</option><option value="men">Men</option><option value="women">Women</option></select>
        <select className="input w-auto py-2.5" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option>{marketCategories().map((k) => <option key={k} value={k}>{CATEGORY_META[k].label}</option>)}</select>
        <select className="input w-auto py-2.5" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Any status</option><option value="active">Active</option><option value="draft">Draft</option></select>
      </div>
      <Table head={["Product", "Category", "Price", "Stock", "Rating", "Status", ""]}>
        {list.map((p) => {
          const stock = Object.values(p.stock).reduce((a, b) => a + b, 0);
          return (
            <tr key={p.id} className="hover:bg-cream/50">
              <td className="px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <div className="h-14 w-11 shrink-0 overflow-hidden rounded-lg bg-cream"><GarmentImage product={p} /></div>
                  <div><p className="font-medium">{p.name}</p><p className="text-xs text-muted">{p.sku} · <span className="capitalize">{p.gender}</span></p></div>
                </div>
              </td>
              <td className="px-4 text-xs">{CATEGORY_META[p.category].label}</td>
              <td className="px-4 whitespace-nowrap">{money(p.price)}{p.compareAt && <p className="text-xs text-muted line-through">{money(p.compareAt)}</p>}</td>
              <td className={cn("px-4 text-xs", stock === 0 ? "font-semibold text-sale" : stock < 15 ? "text-amber-700" : "")}>{stock} units</td>
              <td className="px-4 text-xs">★ {p.rating} ({p.reviewCount})</td>
              <td className="px-4"><button onClick={() => s.upsertProduct({ ...p, active: !p.active })} className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-medium", p.active ? "bg-emerald-50 text-emerald-800" : "bg-neutral-100 text-neutral-600")}>{p.active ? "Active" : "Draft"}</button></td>
              <td className="px-4">
                <div className="flex justify-end gap-1">
                  <Link href={`/product/${p.slug}`} target="_blank" className="grid size-8 place-items-center rounded-lg hover:bg-cream" aria-label="View"><Eye size={15} /></Link>
                  <button className="grid size-8 place-items-center rounded-lg hover:bg-cream" onClick={() => setEdit(p)} aria-label="Edit"><Pencil size={15} /></button>
                  <button className="grid size-8 place-items-center rounded-lg hover:bg-cream" aria-label="Duplicate" onClick={() => { const id = `p${Date.now()}`; s.upsertProduct({ ...p, id, slug: `${p.slug}-copy-${id.slice(-4)}`, name: `${p.name} (Copy)`, sku: `${p.sku}-C`, active: false }); notify("Product duplicated as draft"); }}><Copy size={15} /></button>
                  <button className="grid size-8 place-items-center rounded-lg text-sale hover:bg-red-50" aria-label="Delete" onClick={() => { if (confirm(`Delete ${p.name}?`)) { s.deleteProduct(p.id); notify("Product deleted"); } }}><Trash2 size={15} /></button>
                </div>
              </td>
            </tr>
          );
        })}
      </Table>
      <Drawer open={!!edit} onClose={() => setEdit(null)} title={edit === "new" ? "Add product" : "Edit product"} wide>
        {edit && <ProductEditor product={edit === "new" ? undefined : edit} onDone={() => setEdit(null)} />}
      </Drawer>
    </>
  );
}
