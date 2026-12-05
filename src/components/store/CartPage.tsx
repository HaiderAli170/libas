"use client";
import Link from "next/link";
import { useState } from "react";
import { Minus, Plus, Trash2, Heart, Tag, Truck, Lock } from "lucide-react";
import { totals, useStore, useUI } from "@/lib/store";
import { GarmentImage } from "@/components/ui/GarmentImage";
import { ProductCard } from "./ProductCard";
import { money } from "@/lib/utils";

export function CouponBox() {
  const s = useStore();
  const t = totals(s);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; m: string } | null>(null);
  return s.coupon ? (
    <div className="flex items-center justify-between rounded-xl bg-ok/10 px-4 py-3 text-sm text-ok">
      <span className="flex items-center gap-2"><Tag size={14} /> <b>{s.coupon}</b> applied</span>
      <button onClick={() => { s.removeCoupon(); setMsg(null); }} className="text-xs underline">Remove</button>
    </div>
  ) : (
    <form onSubmit={(e) => { e.preventDefault(); const r = s.applyCoupon(code, t.subtotal); setMsg({ ok: r.ok, m: r.message }); }}>
      <div className="flex gap-2">
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Discount code" className="input py-2.5" aria-label="Discount code" />
        <button className="btn-light shrink-0 px-5 py-2.5">Apply</button>
      </div>
      {msg && <p className={`mt-2 text-xs ${msg.ok ? "text-ok" : "text-sale"}`}>{msg.m}</p>}
      <p className="mt-2 text-[11px] text-muted">Try WELCOME10, FLAT1000 or FREESHIP</p>
    </form>
  );
}

export function CartPage() {
  const s = useStore();
  const ui = useUI();
  const t = totals(s);
  const suggestions = s.products.filter((p) => p.active && p.bestseller && !s.cart.some((c) => c.productId === p.id)).slice(0, 4);
  return (
    <div className="container-x py-12">
      <h1 className="font-display text-4xl md:text-6xl">Shopping bag</h1>
      {t.lines.length === 0 ? (
        <div className="mt-10 rounded-3xl bg-cream p-16 text-center">
          <p className="font-display text-2xl">Your bag is empty</p>
          <Link href="/shop" className="btn-dark mt-6">Start shopping</Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="mb-6 rounded-2xl border border-line p-4 text-sm">
              <p className="flex items-center gap-2"><Truck size={16} />{t.toFree > 0 ? <>Add <b>{money(t.toFree)}</b> more for free delivery</> : <b className="text-ok">Free delivery unlocked</b>}</p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sand"><div className="h-full bg-ink transition-all" style={{ width: `${Math.min(100, (t.subtotal / s.settings.freeShippingThreshold) * 100)}%` }} /></div>
            </div>
            <ul className="divide-y divide-line border-y border-line">
              {t.lines.map((l) => (
                <li key={l.key} className="flex gap-5 py-6">
                  <Link href={`/product/${l.product.slug}`} className="h-40 w-30 shrink-0 overflow-hidden rounded-2xl bg-cream"><GarmentImage product={l.product} color={l.color} /></Link>
                  <div className="flex flex-1 flex-col">
                    <div className="flex justify-between gap-4">
                      <div>
                        <Link href={`/product/${l.product.slug}`} className="font-medium hover:underline">{l.product.name}</Link>
                        <p className="mt-1 text-sm text-muted">{l.color} · Size {l.size}</p>
                        <p className="mt-1 text-sm">{money(l.product.price)}</p>
                      </div>
                      <p className="font-semibold">{money(l.product.price * l.qty)}</p>
                    </div>
                    <div className="mt-auto flex items-center gap-4">
                      <div className="flex items-center rounded-full border border-line">
                        <button className="grid size-9 place-items-center" onClick={() => s.setQty(l.key, l.qty - 1)} aria-label="Decrease"><Minus size={14} /></button>
                        <span className="w-6 text-center text-sm">{l.qty}</span>
                        <button className="grid size-9 place-items-center" onClick={() => s.setQty(l.key, l.qty + 1)} aria-label="Increase"><Plus size={14} /></button>
                      </div>
                      <button onClick={() => { if (!s.wishlist.includes(l.productId)) s.toggleWishlist(l.productId); s.removeFromCart(l.key); ui.notify("Moved to wishlist"); }} className="flex items-center gap-1.5 text-xs text-muted hover:text-ink"><Heart size={14} /> Save for later</button>
                      <button onClick={() => s.removeFromCart(l.key)} className="flex items-center gap-1.5 text-xs text-muted hover:text-sale"><Trash2 size={14} /> Remove</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <aside className="lg:col-span-4">
            <div className="card sticky top-28 space-y-4 p-6">
              <h2 className="font-display text-2xl">Order summary</h2>
              <CouponBox />
              <div className="space-y-2 border-t border-line pt-4 text-sm">
                <div className="flex justify-between"><span>Subtotal ({t.count} items)</span><span>{money(t.subtotal)}</span></div>
                {t.discount > 0 && <div className="flex justify-between text-ok"><span>Discount</span><span>-{money(t.discount)}</span></div>}
                <div className="flex justify-between"><span>Delivery</span><span>{t.shipping === 0 ? "Free" : money(t.shipping)}</span></div>
              </div>
              <div className="flex justify-between border-t border-line pt-4 text-lg font-semibold"><span>Total</span><span>{money(t.total)}</span></div>
              <Link href="/checkout" className="btn-dark w-full py-4"><Lock size={15} /> Secure checkout</Link>
              <p className="text-center text-[11px] text-muted">COD · Visa · Mastercard · JazzCash · Easypaisa · Bank transfer</p>
            </div>
          </aside>
        </div>
      )}
      {suggestions.length > 0 && (
        <section className="mt-24">
          <h2 className="mb-8 font-display text-3xl">You may also like</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4">{suggestions.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}
    </div>
  );
}
