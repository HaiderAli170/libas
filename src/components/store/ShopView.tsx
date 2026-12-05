"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ChevronDown, Grid2x2, Grid3x3, SlidersHorizontal, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { CATEGORY_META } from "@/lib/data";
import type { Category, Product } from "@/lib/types";
import { ProductCard } from "./ProductCard";
import { searchProducts } from "@/lib/search";
import { cn, pkr } from "@/lib/utils";

const SORTS = { featured: "Featured", new: "Newest", "price-asc": "Price: low to high", "price-desc": "Price: high to low", rating: "Top rated", popular: "Most popular" } as const;
type SortKey = keyof typeof SORTS;
const PRICE = [
  ["0-2999", "Under Rs 3,000"],
  ["3000-5999", "Rs 3,000 – 5,999"],
  ["6000-9999", "Rs 6,000 – 9,999"],
  ["10000-999999", "Rs 10,000+"],
];
const PAGE = 12;

export function ShopView() {
  const sp = useSearchParams();
  const router = useRouter();
  const all = useStore((s) => s.products);
  const [mobile, setMobile] = useState(false);
  const [cols, setCols] = useState<3 | 4>(4);
  const [shown, setShown] = useState(PAGE);

  const get = (k: string) => sp.getAll(k).flatMap((v) => v.split(",")).filter(Boolean);
  const gender = sp.get("gender");
  const collection = sp.get("collection");
  const q = sp.get("q") ?? "";
  const cats = get("category") as Category[];
  const sizes = get("size");
  const colors = get("color");
  const fabrics = get("fabric");
  const prices = get("price");
  const sort = (sp.get("sort") ?? "featured") as SortKey;
  const inStock = sp.get("stock") === "1";

  const setParam = (k: string, v: string | null, multi = false) => {
    const n = new URLSearchParams(sp.toString());
    if (multi && v) {
      const cur = get(k);
      const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
      n.delete(k);
      if (next.length) n.set(k, next.join(","));
    } else if (v === null) n.delete(k);
    else n.set(k, v);
    setShown(PAGE);
    router.replace(`/shop?${n.toString()}`, { scroll: false });
  };

  const base = useMemo(() => {
    let list = q ? searchProducts(all, q) : all.filter((p) => p.active);
    if (gender) list = list.filter((p) => p.gender === gender);
    if (collection === "new") list = list.filter((p) => p.isNew);
    if (collection === "sale") list = list.filter((p) => p.compareAt);
    if (collection === "bestsellers") list = list.filter((p) => p.bestseller);
    return list;
  }, [all, q, gender, collection]);

  const filtered = useMemo(() => {
    let list = base;
    if (cats.length) list = list.filter((p) => cats.includes(p.category));
    if (sizes.length) list = list.filter((p) => sizes.some((s) => (p.stock[s] ?? 0) > 0));
    if (colors.length) list = list.filter((p) => p.colors.some((c) => colors.includes(c.name)));
    if (fabrics.length) list = list.filter((p) => fabrics.includes(p.fabric));
    if (prices.length) list = list.filter((p) => prices.some((r) => { const [a, b] = r.split("-").map(Number); return p.price >= a && p.price <= b; }));
    if (inStock) list = list.filter((p) => Object.values(p.stock).some((n) => n > 0));
    const s = [...list];
    if (sort === "new") s.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (sort === "price-asc") s.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") s.sort((a, b) => b.price - a.price);
    if (sort === "rating") s.sort((a, b) => b.rating - a.rating);
    if (sort === "popular") s.sort((a, b) => b.reviewCount - a.reviewCount);
    if (sort === "featured" && !q) s.sort((a, b) => Number(!!b.bestseller) + Number(!!b.isNew) - (Number(!!a.bestseller) + Number(!!a.isNew)));
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, sp]);

  const facets = useMemo(() => {
    const count = <T,>(fn: (p: Product) => T[]) => {
      const m = new Map<T, number>();
      base.forEach((p) => new Set(fn(p)).forEach((k) => m.set(k, (m.get(k) ?? 0) + 1)));
      return [...m.entries()];
    };
    return {
      cats: count((p) => [p.category]),
      sizes: count((p) => p.sizes),
      colors: count((p) => p.colors.map((c) => `${c.name}|${c.hex}`)),
      fabrics: count((p) => [p.fabric]).sort((a, b) => b[1] - a[1]).slice(0, 12),
    };
  }, [base]);

  const title = q ? `Results for “${q}”` : cats.length === 1 ? CATEGORY_META[cats[0]].label : collection === "new" ? "New Arrivals" : collection === "sale" ? "Sale" : collection === "bestsellers" ? "Bestsellers" : "All Products";
  const active = [...cats.map((c) => ["category", c, CATEGORY_META[c]?.label]), ...sizes.map((s) => ["size", s, `Size ${s}`]), ...colors.map((c) => ["color", c, c]), ...fabrics.map((f) => ["fabric", f, f]), ...prices.map((p) => ["price", p, PRICE.find((x) => x[0] === p)?.[1]])] as [string, string, string][];

  const Filters = (
    <div className="space-y-1">
      {!gender && !q ? null : (
        <div className="flex gap-2 pb-4">
          {["women", "men"].map((g) => (
            <button key={g} onClick={() => setParam("gender", gender === g ? null : g)} className={cn("chip capitalize", gender === g && "border-ink bg-ink text-white")}>{g}</button>
          ))}
        </div>
      )}
      <Facet title="Category">
        {facets.cats.map(([c, n]) => <Check key={c} checked={cats.includes(c)} onChange={() => setParam("category", c, true)} label={CATEGORY_META[c].label} count={n} />)}
      </Facet>
      <Facet title="Size">
        <div className="flex flex-wrap gap-2">
          {facets.sizes.map(([s]) => <button key={s} onClick={() => setParam("size", s, true)} className={cn("min-w-11 rounded-lg border px-2.5 py-1.5 text-xs", sizes.includes(s) ? "border-ink bg-ink text-white" : "border-line hover:border-ink")}>{s}</button>)}
        </div>
      </Facet>
      <Facet title="Colour">
        <div className="grid grid-cols-2 gap-2">
          {facets.colors.map(([k, n]) => {
            const [name, hex] = k.split("|");
            return (
              <button key={k} onClick={() => setParam("color", name, true)} className={cn("flex items-center gap-2 rounded-lg px-1 py-1 text-left text-xs", colors.includes(name) && "bg-cream font-semibold")}>
                <span className={cn("size-5 shrink-0 rounded-full border border-black/10", colors.includes(name) && "ring-2 ring-ink ring-offset-1")} style={{ background: hex }} /> {name} <span className="text-muted">({n})</span>
              </button>
            );
          })}
        </div>
      </Facet>
      <Facet title="Price">
        {PRICE.map(([k, l]) => <Check key={k} checked={prices.includes(k)} onChange={() => setParam("price", k, true)} label={l} />)}
      </Facet>
      <Facet title="Fabric" closed>
        {facets.fabrics.map(([f, n]) => <Check key={f} checked={fabrics.includes(f)} onChange={() => setParam("fabric", f, true)} label={f} count={n} />)}
      </Facet>
      <label className="flex items-center justify-between py-4 text-sm">
        In stock only
        <input type="checkbox" checked={inStock} onChange={() => setParam("stock", inStock ? null : "1")} className="size-4 accent-black" />
      </label>
    </div>
  );

  return (
    <div className="container-x py-10">
      <nav className="mb-6 text-xs text-muted" aria-label="Breadcrumb">
        <Link href="/">Home</Link> / <Link href="/shop">Shop</Link>{gender && <> / <span className="capitalize">{gender}</span></>}
      </nav>
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-4xl md:text-6xl">{gender && !q ? <span className="capitalize">{gender}&apos;s </span> : null}{title}</h1>
          <p className="mt-2 text-sm text-muted">{filtered.length} products{cats.length === 1 && ` · ${CATEGORY_META[cats[0]].blurb}`}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setMobile(true)} className="chip py-2 lg:hidden"><SlidersHorizontal size={14} /> Filters {active.length > 0 && `(${active.length})`}</button>
          <div className="relative">
            <select value={sort} onChange={(e) => setParam("sort", e.target.value)} className="appearance-none rounded-full border border-line bg-white py-2 pr-9 pl-4 text-xs outline-none hover:border-ink" aria-label="Sort by">
              {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" />
          </div>
          <div className="hidden rounded-full border border-line p-1 lg:flex">
            <button aria-label="3 columns" onClick={() => setCols(3)} className={cn("rounded-full p-1.5", cols === 3 && "bg-cream")}><Grid2x2 size={15} /></button>
            <button aria-label="4 columns" onClick={() => setCols(4)} className={cn("rounded-full p-1.5", cols === 4 && "bg-cream")}><Grid3x3 size={15} /></button>
          </div>
        </div>
      </div>

      {active.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {active.map(([k, v, l]) => <button key={k + v} onClick={() => setParam(k, v, true)} className="chip bg-cream">{l} <X size={12} /></button>)}
          <button onClick={() => router.replace(`/shop?${new URLSearchParams({ ...(gender ? { gender } : {}), ...(q ? { q } : {}), ...(collection ? { collection } : {}) })}`)} className="text-xs underline underline-offset-4">Clear all</button>
        </div>
      )}

      <div className="grid gap-10 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block"><div className="sticky top-28">{Filters}</div></aside>
        <div>
          {filtered.length === 0 ? (
            <div className="rounded-3xl bg-cream p-16 text-center">
              <p className="font-display text-2xl">No products match these filters</p>
              <p className="mt-2 text-sm text-muted">Try removing a filter or searching for something else.</p>
            </div>
          ) : (
            <>
              <div className={cn("grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3", cols === 4 ? "xl:grid-cols-4" : "xl:grid-cols-3")}>
                {filtered.slice(0, shown).map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
              {shown < filtered.length && (
                <div className="mt-14 flex flex-col items-center gap-3">
                  <p className="text-xs text-muted">Showing {Math.min(shown, filtered.length)} of {filtered.length}</p>
                  <div className="h-0.5 w-48 overflow-hidden rounded bg-sand"><div className="h-full bg-ink" style={{ width: `${(shown / filtered.length) * 100}%` }} /></div>
                  <button onClick={() => setShown((s) => s + PAGE)} className="btn-light mt-2">Load more</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* mobile filters */}
      <div className={cn("fixed inset-0 z-[70] lg:hidden", mobile ? "visible" : "invisible")}>
        <div className={cn("absolute inset-0 bg-black/40 transition", mobile ? "opacity-100" : "opacity-0")} onClick={() => setMobile(false)} />
        <div className={cn("absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white p-6 transition-transform duration-500 ease-out-expo", mobile ? "translate-y-0" : "translate-y-full")}>
          <div className="mb-4 flex items-center justify-between"><p className="font-display text-2xl">Filters</p><button onClick={() => setMobile(false)} aria-label="Close filters"><X /></button></div>
          {Filters}
          <button onClick={() => setMobile(false)} className="btn-dark sticky bottom-0 mt-4 w-full">Show {filtered.length} products</button>
        </div>
      </div>
    </div>
  );
}

function Facet({ title, children, closed }: { title: string; children: React.ReactNode; closed?: boolean }) {
  const [open, setOpen] = useState(!closed);
  return (
    <div className="border-b border-line py-4">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-sm font-semibold">
        {title} <ChevronDown size={15} className={cn("transition", open && "rotate-180")} />
      </button>
      {open && <div className="mt-3 space-y-2">{children}</div>}
    </div>
  );
}
function Check({ checked, onChange, label, count }: { checked: boolean; onChange: () => void; label: string; count?: number }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm">
      <input type="checkbox" checked={checked} onChange={onChange} className="size-4 accent-black" />
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-xs text-muted">{count}</span>}
    </label>
  );
}
export { pkr };
