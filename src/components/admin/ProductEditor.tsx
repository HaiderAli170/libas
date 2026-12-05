"use client";
import { market } from "@/lib/market";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { useStore, useUI } from "@/lib/store";
import { CATEGORY_META, marketCategories } from "@/lib/data";
import type { Category, ColorOption, Gender, Pattern, Product } from "@/lib/types";
import { GarmentImage } from "@/components/ui/GarmentImage";

const PATTERNS: Pattern[] = ["solid", "stripes", "check", "block", "floral", "embroidered"];
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export function ProductEditor({ product, onDone }: { product?: Product; onDone: () => void }) {
  const s = useStore();
  const notify = useUI((u) => u.notify);
  const [p, setP] = useState<Product>(() =>
    product ?? {
      id: `p${Date.now()}`, slug: "", name: "", gender: "women", category: "shalwar-kameez", silhouette: "kameez", pattern: "solid", fabric: "Lawn", price: 4990,
      colors: [{ name: "Ivory", hex: "#f4f1ea", accent: "#c9b37e" }], sizes: ["XS", "S", "M", "L", "XL"], stock: { XS: 10, S: 10, M: 10, L: 10, XL: 10 },
      description: "", details: [], care: ["Hand or machine wash cold", "Iron on medium heat"], tags: [], rating: 5, reviewCount: 0, createdAt: new Date().toISOString(), active: true, sku: `LB-NEW-${String(Date.now()).slice(-4)}`, isNew: true,
    },
  );
  const [err, setErr] = useState("");
  const [newColor, setNewColor] = useState<ColorOption>({ name: "", hex: "#1f2a44" });
  const [newSize, setNewSize] = useState("");
  const set = <K extends keyof Product>(k: K, v: Product[K]) => setP((x) => ({ ...x, [k]: v }));

  const save = () => {
    if (p.name.trim().length < 3) return setErr("Name is required");
    if (!(p.price > 0)) return setErr("Price must be greater than zero");
    if (p.compareAt && p.compareAt <= p.price) return setErr("Compare-at price must be higher than price");
    if (!p.colors.length || !p.sizes.length) return setErr("Add at least one colour and size");
    const slug = p.slug || slugify(p.name);
    if (s.products.some((x) => x.slug === slug && x.id !== p.id)) return setErr("Another product already uses this URL slug");
    s.upsertProduct({ ...p, slug, silhouette: CATEGORY_META[p.category].silhouette, tags: [p.pattern, p.fabric.toLowerCase(), CATEGORY_META[p.category].label.toLowerCase()] });
    notify(product ? "Product updated" : "Product created");
    onDone();
  };

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_220px]">
      <div className="space-y-5">
        <div><label className="label">Name</label><input className="input" value={p.name} onChange={(e) => set("name", e.target.value)} /></div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div><label className="label">Gender</label><select className="input" value={p.gender} onChange={(e) => set("gender", e.target.value as Gender)}><option value="women">Women</option><option value="men">Men</option></select></div>
          <div><label className="label">Category</label><select className="input" value={p.category} onChange={(e) => set("category", e.target.value as Category)}>{marketCategories().map((k) => <option key={k} value={k}>{CATEGORY_META[k].label}</option>)}</select></div>
          <div><label className="label">Pattern</label><select className="input capitalize" value={p.pattern} onChange={(e) => set("pattern", e.target.value as Pattern)}>{PATTERNS.map((x) => <option key={x}>{x}</option>)}</select></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div><label className="label">Price ({market().currency})</label><input type="number" className="input" value={p.price} onChange={(e) => set("price", +e.target.value)} /></div>
          <div><label className="label">Compare-at ({market().currency})</label><input type="number" className="input" value={p.compareAt ?? ""} onChange={(e) => set("compareAt", e.target.value ? +e.target.value : undefined)} /></div>
          <div><label className="label">SKU</label><input className="input" value={p.sku} onChange={(e) => set("sku", e.target.value)} /></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Fabric</label><input className="input" value={p.fabric} onChange={(e) => set("fabric", e.target.value)} /></div>
          <div><label className="label">URL slug</label><input className="input" placeholder={slugify(p.name) || "auto"} value={p.slug} onChange={(e) => set("slug", slugify(e.target.value))} /></div>
        </div>
        <div><label className="label">Description</label><textarea className="input min-h-24" value={p.description} onChange={(e) => set("description", e.target.value)} /></div>
        <div><label className="label">Details (one per line)</label><textarea className="input min-h-20" value={p.details.join("\n")} onChange={(e) => set("details", e.target.value.split("\n").filter(Boolean))} /></div>
        <div><label className="label">Photo URLs (optional, one per line: front, alternate, detail)</label><textarea className="input min-h-16" placeholder="https://…" value={(p.images ?? []).join("\n")} onChange={(e) => set("images", e.target.value.split("\n").map((x) => x.trim()).filter(Boolean))} /><p className="mt-1 text-xs text-muted">Without photos the store renders garment artwork from the colour and pattern. Try-on always uses the generated garment overlay.</p></div>

        <div>
          <label className="label">Colours</label>
          <div className="flex flex-wrap gap-2">
            {p.colors.map((c) => (
              <span key={c.name} className="chip"><span className="size-3.5 rounded-full border border-black/10" style={{ background: c.hex }} /> {c.name} <button onClick={() => set("colors", p.colors.filter((x) => x.name !== c.name))} aria-label={`Remove ${c.name}`}><X size={12} /></button></span>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input type="color" value={newColor.hex} onChange={(e) => setNewColor({ ...newColor, hex: e.target.value })} className="h-11 w-12 rounded-lg border border-line" aria-label="Colour" />
            <input className="input py-2" placeholder="Colour name" value={newColor.name} onChange={(e) => setNewColor({ ...newColor, name: e.target.value })} />
            <button className="btn-light shrink-0 py-2" onClick={() => { if (newColor.name.trim() && !p.colors.some((c) => c.name === newColor.name)) { set("colors", [...p.colors, { ...newColor, name: newColor.name.trim() }]); setNewColor({ name: "", hex: newColor.hex }); } }}><Plus size={14} /> Add</button>
          </div>
        </div>

        <div>
          <label className="label">Sizes & stock</label>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {p.sizes.map((sz) => (
              <div key={sz} className="rounded-xl border border-line p-2">
                <div className="mb-1 flex items-center justify-between text-xs font-semibold">{sz}<button onClick={() => { const st = { ...p.stock }; delete st[sz]; setP({ ...p, sizes: p.sizes.filter((x) => x !== sz), stock: st }); }} aria-label={`Remove ${sz}`}><X size={11} /></button></div>
                <input type="number" min={0} className="w-full rounded-lg border border-line px-2 py-1 text-sm" value={p.stock[sz] ?? 0} onChange={(e) => set("stock", { ...p.stock, [sz]: Math.max(0, +e.target.value) })} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-2"><input className="input py-2" placeholder="New size, e.g. XXL or 38" value={newSize} onChange={(e) => setNewSize(e.target.value)} /><button className="btn-light shrink-0 py-2" onClick={() => { const v = newSize.trim(); if (v && !p.sizes.includes(v)) { setP({ ...p, sizes: [...p.sizes, v], stock: { ...p.stock, [v]: 0 } }); setNewSize(""); } }}><Plus size={14} /> Add</button></div>
        </div>
        <div className="flex flex-wrap gap-5 text-sm">
          {([["active", "Active (visible in store)"], ["isNew", "Mark as new"], ["bestseller", "Bestseller"]] as const).map(([k, l]) => (
            <label key={k} className="flex items-center gap-2"><input type="checkbox" className="accent-black" checked={!!p[k]} onChange={(e) => set(k, e.target.checked)} /> {l}</label>
          ))}
        </div>
        {err && <p className="text-sm text-sale">{err}</p>}
        <div className="flex gap-2"><button className="btn-dark" onClick={save}>{product ? "Save changes" : "Create product"}</button><button className="btn-light" onClick={onDone}>Cancel</button></div>
      </div>
      <div className="space-y-3">
        <p className="label">Preview</p>
        <div className="aspect-[3/4] overflow-hidden rounded-2xl bg-cream"><GarmentImage product={{ ...p, silhouette: CATEGORY_META[p.category].silhouette }} /></div>
        <div className="aspect-[3/4] overflow-hidden rounded-2xl bg-neutral-900 p-4"><GarmentImage product={{ ...p, silhouette: CATEGORY_META[p.category].silhouette }} view="tryon" className="object-contain" /></div>
        <p className="text-center text-[11px] text-muted">Try-on overlay</p>
      </div>
    </div>
  );
}
