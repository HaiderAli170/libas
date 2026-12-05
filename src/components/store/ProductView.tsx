"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Heart, Minus, Plus, Ruler, ScanFace, Share2, ShieldCheck, Truck, RotateCcw, Banknote, ChevronDown, MapPin, X, Check } from "lucide-react";
import { useStore, useUI } from "@/lib/store";
import { CATEGORY_META } from "@/lib/data";
import { market } from "@/lib/market";
import { canTryOn } from "@/lib/tryon/can-try-on";
import { GarmentImage } from "@/components/ui/GarmentImage";
import { Stars } from "@/components/ui/Stars";
import { ProductCard } from "./ProductCard";
import { Reviews } from "./Reviews";
import { cn, deliveryWindow, money } from "@/lib/utils";
import type { Product } from "@/lib/types";

export function ProductView() {
  const { slug } = useParams<{ slug: string }>();
  const products = useStore((s) => s.products);
  const hydrated = useStore((s) => s.hydrated);
  const product = products.find((p) => p.slug === slug);
  if (!product) {
    return hydrated ? (
      <div className="container-x py-32 text-center">
        <p className="font-display text-4xl">Product not found</p>
        <Link href="/shop" className="btn-dark mt-6">Continue shopping</Link>
      </div>
    ) : (
      <div className="container-x py-32 text-center text-muted">Loading…</div>
    );
  }
  return <ProductDetail key={product.id} product={product} />;
}

function ProductDetail({ product }: { product: Product }) {
  const s = useStore();
  const ui = useUI();
  const router = useRouter();
  const [color, setColor] = useState(product.colors[0].name);
  const [size, setSize] = useState<string>("");
  const [qty, setQty] = useState(1);
  const [view, setView] = useState<"front" | "flat" | "detail">("front");
  const [sizeGuide, setSizeGuide] = useState(false);
  const [city, setCity] = useState(market().defaultCity);
  const [sizeErr, setSizeErr] = useState(false);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const wish = s.wishlist.includes(product.id);
  const stock = size ? product.stock[size] ?? 0 : Object.values(product.stock).reduce((a, b) => a + b, 0);
  const off = product.compareAt ? Math.round((1 - product.price / product.compareAt) * 100) : 0;
  const reviews = s.reviews.filter((r) => r.productId === product.id && r.approved);
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : product.rating;

  const { viewed } = s;
  useEffect(() => {
    viewed(product.id);
  }, [product.id, viewed]);

  useGSAP(() => {
    gsap.from(".pd-in", { y: 30, opacity: 0, stagger: 0.06, duration: 0.9, ease: "power3.out" });
    gsap.from(".pd-img", { scale: 1.08, opacity: 0, duration: 1.2, ease: "expo.out" });
  }, { scope: ref });

  const related = useMemo(() => s.products.filter((p) => p.id !== product.id && p.active && p.gender === product.gender && (p.category === product.category || p.pattern === product.pattern)).slice(0, 4), [s.products, product]);
  const recent = s.recent.filter((id) => id !== product.id).map((id) => s.products.find((p) => p.id === id)).filter(Boolean).slice(0, 4) as Product[];

  const add = (buy = false) => {
    if (!size) {
      setSizeErr(true);
      return;
    }
    s.addToCart(product.id, size, color, qty);
    if (buy) router.push("/checkout");
    else {
      ui.notify(`Added to bag: ${product.name} (${size})`);
      ui.set({ cartOpen: true });
    }
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku,
    description: product.description,
    brand: { "@type": "Brand", name: "LIBAAS" },
    aggregateRating: { "@type": "AggregateRating", ratingValue: avg.toFixed(1), reviewCount: product.reviewCount },
    offers: { "@type": "Offer", priceCurrency: "PKR", price: product.price, availability: stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
  };

  return (
    <div ref={ref} className="container-x py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className="mb-6 text-xs text-muted" aria-label="Breadcrumb">
        <Link href="/">Home</Link> / <Link href={`/shop?gender=${product.gender}`} className="capitalize">{product.gender}</Link> / <Link href={`/shop?gender=${product.gender}&category=${product.category}`}>{CATEGORY_META[product.category].label}</Link> / <span className="text-ink">{product.name}</span>
      </nav>
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Gallery */}
        <div className="min-w-0 lg:col-span-7">
          <div className="flex flex-col-reverse gap-3 md:flex-row">
            <div className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] md:flex-col md:overflow-visible md:pb-0 [&>*]:shrink-0">
              {(["front", "flat", "detail"] as const).map((v) => (
                <button key={v} onClick={() => setView(v)} className={cn("aspect-[3/4] w-20 overflow-hidden rounded-xl border-2 bg-cream", view === v ? "border-ink" : "border-transparent")} aria-label={`View ${v}`}>
                  <GarmentImage product={product} color={color} view={v} />
                </button>
              ))}
              {canTryOn(product) && <button onClick={() => ui.set({ tryOn: { productId: product.id, color } })} className="grid aspect-[3/4] w-20 place-items-center rounded-xl border-2 border-dashed border-line text-center text-[10px] font-medium hover:border-ink">
                <span><ScanFace className="mx-auto mb-1" size={18} />Try on</span>
              </button>}
            </div>
            <div
              className="pd-img relative aspect-[3/4] flex-1 cursor-zoom-in overflow-hidden rounded-3xl bg-cream"
              onMouseMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
              }}
              onMouseLeave={() => setZoom(null)}
            >
              <div className="h-full w-full transition-transform duration-300" style={zoom ? { transform: "scale(2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}>
                <GarmentImage product={product} color={color} view={view} />
              </div>
              {off > 0 && <span className="absolute start-4 top-4 rounded-full bg-sale px-3 py-1 text-xs font-semibold text-white">-{off}%</span>}
              {canTryOn(product) && <button onClick={() => ui.set({ tryOn: { productId: product.id, color } })} className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white/95 px-5 py-3 text-sm font-medium shadow-xl backdrop-blur transition hover:scale-105">
                <ScanFace size={17} /> See it on you · Virtual try-on
              </button>}
            </div>
          </div>
        </div>

        {/* Info */}
        <div className="min-w-0 lg:col-span-5">
          <div className="lg:sticky lg:top-28">
            <p className="pd-in eyebrow mb-2">{CATEGORY_META[product.category].label} · {product.fabric}</p>
            <h1 className="pd-in font-display text-3xl leading-tight md:text-[42px]">{product.name}</h1>
            <a href="#reviews" className="pd-in mt-3 flex items-center gap-2 text-sm"><Stars value={avg} /> <span className="text-muted underline-offset-4 hover:underline">{`${avg.toFixed(1)} · ${product.reviewCount} reviews`}</span></a>
            <div className="pd-in mt-5 flex items-baseline gap-3">
              <span className={cn("text-2xl font-semibold", off && "text-sale")}>{money(product.price)}</span>
              {product.compareAt && <><span className="text-muted line-through">{money(product.compareAt)}</span><span className="rounded-full bg-sale/10 px-2 py-0.5 text-xs font-medium text-sale">Save {money(product.compareAt - product.price)}</span></>}
            </div>
            <p className="pd-in mt-1 text-xs text-muted">{`Inclusive of all taxes. SKU ${product.sku}`}</p>

            <div className="pd-in mt-7">
              <p className="mb-3 text-sm">Colour: <b>{color}</b></p>
              <div className="flex flex-wrap gap-2.5">
                {product.colors.map((c) => (
                  <button key={c.name} onClick={() => setColor(c.name)} title={c.name} aria-label={c.name} className={cn("size-9 rounded-full border border-black/10 transition", color === c.name && "ring-2 ring-ink ring-offset-2")} style={{ background: c.hex }} />
                ))}
              </div>
            </div>

            <div className="pd-in mt-7">
              <div className="mb-3 flex items-center justify-between text-sm">
                <p>Size: <b>{size || "Select"}</b></p>
                <button onClick={() => setSizeGuide(true)} className="flex items-center gap-1.5 text-xs underline underline-offset-4"><Ruler size={14} /> Size guide & fit finder</button>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((sz) => {
                  const n = product.stock[sz] ?? 0;
                  return (
                    <button key={sz} disabled={!n} onClick={() => { setSize(sz); setSizeErr(false); }} className={cn("relative min-w-14 rounded-xl border px-4 py-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:text-neutral-300", size === sz ? "border-ink bg-ink text-white" : "border-line hover:border-ink", sizeErr && "border-sale")}>
                      {sz}
                      {!n && <span className="absolute inset-0 m-auto h-px w-3/4 rotate-[-20deg] bg-neutral-300" />}
                    </button>
                  );
                })}
              </div>
              {sizeErr && <p className="mt-2 text-xs text-sale">Please select a size.</p>}
              {size && stock > 0 && stock <= 5 && <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-sale"><span className="size-1.5 animate-pulse rounded-full bg-sale" /> Only {stock} left in {size}. Order soon</p>}
              {size && stock > 5 && <p className="mt-2 flex items-center gap-1.5 text-xs text-ok"><Check size={13} /> In stock, ready to ship</p>}
            </div>

            <div className="pd-in mt-7 flex gap-2">
              <div className="flex items-center rounded-full border border-line">
                <button className="grid size-12 place-items-center" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease quantity"><Minus size={15} /></button>
                <span className="w-6 text-center text-sm">{qty}</span>
                <button className="grid size-12 place-items-center" onClick={() => setQty(Math.min(10, qty + 1))} aria-label="Increase quantity"><Plus size={15} /></button>
              </div>
              <button onClick={() => add()} disabled={stock === 0} className="btn-dark flex-1 py-4">{stock === 0 ? "Sold out" : "Add to bag"}</button>
              <button onClick={() => { s.toggleWishlist(product.id); ui.notify(wish ? "Removed from wishlist" : "Saved to wishlist"); }} className="grid size-12 shrink-0 place-items-center rounded-full border border-line hover:border-ink" aria-label="Wishlist">
                <Heart size={18} className={wish ? "fill-sale text-sale" : ""} />
              </button>
            </div>
            <div className={cn("pd-in mt-2 grid gap-2", canTryOn(product) ? "grid-cols-2" : "grid-cols-1")}>
              <button onClick={() => add(true)} disabled={stock === 0} className="btn-light py-3.5">Buy it now</button>
              {canTryOn(product) && <button onClick={() => ui.set({ tryOn: { productId: product.id, color } })} className="btn-light py-3.5"><ScanFace size={16} /> Try it on</button>}
            </div>

            <div className="pd-in mt-7 rounded-2xl bg-cream p-5 text-sm">
              <div className="flex items-center gap-3">
                <MapPin size={16} />
                <span>Deliver to</span>
                <select value={city} onChange={(e) => setCity(e.target.value)} className="rounded-lg border border-line bg-white px-2 py-1 text-sm" aria-label="City">
                  {market().cities.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <p className="mt-3 flex items-center gap-3"><Truck size={16} /> Standard: <b>{deliveryWindow(city)}</b></p>
              <p className="mt-1.5 flex items-center gap-3"><Truck size={16} className="opacity-0" /> Express: <b>{deliveryWindow(city, true)}</b></p>
              <p className="mt-1.5 flex items-center gap-3"><Banknote size={16} /> Cash on Delivery available</p>
            </div>
            <div className="pd-in mt-4 grid grid-cols-3 gap-2 text-center text-[11px] text-muted">
              <div className="rounded-xl border border-line p-3"><RotateCcw size={16} className="mx-auto mb-1 text-ink" />7-day exchange</div>
              <div className="rounded-xl border border-line p-3"><ShieldCheck size={16} className="mx-auto mb-1 text-ink" />Secure checkout</div>
              <button onClick={() => { if (navigator.share) navigator.share({ title: product.name, url: location.href }).catch(() => {}); else navigator.clipboard.writeText(location.href); ui.notify("Link ready to share"); }} className="rounded-xl border border-line p-3"><Share2 size={16} className="mx-auto mb-1 text-ink" />Share</button>
            </div>

            <div className="pd-in mt-6">
              <Accordion title="Description" open>{product.description}</Accordion>
              <Accordion title="Details & fabric"><ul className="list-disc space-y-1 ps-5">{product.details.map((d) => <li key={d}>{d}</li>)}</ul></Accordion>
              <Accordion title="Care"><ul className="list-disc space-y-1 ps-5">{product.care.map((d) => <li key={d}>{d}</li>)}</ul></Accordion>
              <Accordion title="Shipping & returns">{market().shippingNote}</Accordion>
            </div>
          </div>
        </div>
      </div>

      <Reviews product={product} />

      {related.length > 0 && (
        <section className="mt-24">
          <h2 className="mb-8 font-display text-3xl md:text-4xl">Complete the look</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4">{related.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}
      {recent.length > 0 && (
        <section className="mt-24">
          <h2 className="mb-8 font-display text-3xl">Recently viewed</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4">{recent.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}

      {/* sticky mobile bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex gap-2 border-t border-line bg-white/95 p-3 backdrop-blur md:hidden">
        {canTryOn(product) && <button onClick={() => ui.set({ tryOn: { productId: product.id, color } })} className="btn-light px-4" aria-label="Try on"><ScanFace size={18} /></button>}
        <button onClick={() => (size ? add() : document.querySelector(".pd-in button[disabled], .pd-in .min-w-14")?.scrollIntoView({ behavior: "smooth", block: "center" }))} className="btn-dark flex-1">{size ? `Add to bag · ${money(product.price * qty)}` : "Select a size"}</button>
      </div>

      {sizeGuide && <SizeGuide product={product} onClose={() => setSizeGuide(false)} onPick={(sz) => { setSize(sz); setSizeGuide(false); }} />}
    </div>
  );
}

function Accordion({ title, children, open: o }: { title: string; children: React.ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(!!o);
  return (
    <div className="border-b border-line">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between py-4 text-sm font-semibold" aria-expanded={open}>
        {title} <ChevronDown size={16} className={cn("transition", open && "rotate-180")} />
      </button>
      <div className={cn("grid transition-all duration-500", open ? "grid-rows-[1fr] pb-4" : "grid-rows-[0fr]")}>
        <div className="overflow-hidden text-sm leading-relaxed text-muted">{children}</div>
      </div>
    </div>
  );
}

const CHART: Record<string, { chest: string; length: string; waist: string }> = {
  XS: { chest: "34", length: "38", waist: "26" },
  S: { chest: "38", length: "40", waist: "28–30" },
  M: { chest: "40", length: "41", waist: "30–32" },
  L: { chest: "42", length: "42", waist: "32–34" },
  XL: { chest: "44", length: "43", waist: "34–36" },
  XXL: { chest: "46", length: "44", waist: "36–38" },
};

function SizeGuide({ product, onClose, onPick }: { product: Product; onClose: () => void; onPick: (s: string) => void }) {
  const [h, setH] = useState(170);
  const [w, setW] = useState(70);
  const [fit, setFit] = useState<"slim" | "regular" | "loose">("regular");
  const bmi = w / (h / 100) ** 2;
  const isJeans = product.category === "jeans";
  let idx = bmi < 19 ? 0 : bmi < 22 ? 1 : bmi < 25 ? 2 : bmi < 28 ? 3 : 4;
  idx += fit === "loose" ? 1 : fit === "slim" ? -1 : 0;
  idx += h > 183 ? 1 : 0;
  idx = Math.max(0, Math.min(product.sizes.length - 1, idx));
  const rec = product.sizes[idx];
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div role="dialog" aria-label="Size guide" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-8" onClick={(e) => e.stopPropagation()}>
        <div className="mb-6 flex items-center justify-between"><h3 className="font-display text-3xl">Size guide</h3><button onClick={onClose} aria-label="Close"><X /></button></div>
        {product.category === "unstitched" ? (
          <p className="text-sm text-muted">Unstitched fabric suits all sizes. A 3-piece includes ~3 m shirt fabric, 2.5 m trouser and 2.5 m dupatta, enough for up to a 46&quot; chest.</p>
        ) : (
          <>
            <div className="rounded-2xl bg-cream p-5">
              <p className="mb-4 text-sm font-semibold">Fit finder</p>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="text-xs">Height: <b>{h} cm</b><input type="range" min={145} max={200} value={h} onChange={(e) => setH(+e.target.value)} className="mt-2 w-full accent-black" /></label>
                <label className="text-xs">Weight: <b>{w} kg</b><input type="range" min={40} max={130} value={w} onChange={(e) => setW(+e.target.value)} className="mt-2 w-full accent-black" /></label>
                <div className="text-xs">Preferred fit
                  <div className="mt-2 flex gap-1">{(["slim", "regular", "loose"] as const).map((f) => <button key={f} onClick={() => setFit(f)} className={cn("flex-1 rounded-lg border py-1.5 capitalize", fit === f ? "border-ink bg-ink text-white" : "border-line")}>{f}</button>)}</div>
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between rounded-xl bg-white p-4">
                <p className="text-sm">We recommend <b className="text-lg">{rec}</b></p>
                <button onClick={() => onPick(rec)} className="btn-dark py-2">Select {rec}</button>
              </div>
            </div>
            <table className="mt-6 w-full text-start text-sm">
              <thead><tr className="border-b border-line text-xs text-muted uppercase"><th className="py-2">Size</th>{isJeans ? <th>Waist (in)</th> : <><th>Chest (in)</th><th>Length (in)</th></>}</tr></thead>
              <tbody>
                {product.sizes.map((s) => (
                  <tr key={s} className="border-b border-line"><td className="py-2.5 font-medium">{s}</td>{isJeans ? <td>{s}</td> : <><td>{CHART[s]?.chest}</td><td>{CHART[s]?.length}</td></>}</tr>
                ))}
              </tbody>
            </table>
            <p className="mt-4 text-xs text-muted">Measure around the fullest part of your chest, keeping the tape horizontal. If you’re between sizes, size up for a relaxed fit.</p>
          </>
        )}
      </div>
    </div>
  );
}
