"use client";
import Link from "next/link";
import { Minus, Plus, X, Truck, ShoppingBag } from "lucide-react";
import { totals, useStore, useUI } from "@/lib/store";
import { GarmentImage } from "@/components/ui/GarmentImage";
import { cn, money } from "@/lib/utils";
import { useEffect } from "react";

export function CartDrawer() {
  const ui = useUI();
  const s = useStore();
  const t = totals(s);
  const open = ui.cartOpen;
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && ui.set({ cartOpen: false });
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, ui]);
  const pct = Math.min(100, (t.subtotal / s.settings.freeShippingThreshold) * 100);
  return (
    <div className={cn("fixed inset-0 z-[70] overflow-hidden", open ? "visible" : "invisible")} aria-hidden={!open}>
      <div className={cn("absolute inset-0 bg-black/40 backdrop-blur-sm transition duration-500", open ? "opacity-100" : "opacity-0")} onClick={() => ui.set({ cartOpen: false })} />
      <aside role="dialog" aria-label="Shopping bag" className={cn("absolute inset-y-0 end-0 flex w-full max-w-md flex-col bg-white shadow-2xl transition-transform duration-700 ease-out-expo", open ? "translate-x-0" : "translate-x-full rtl:-translate-x-full")}>
        <div className="flex items-center justify-between border-b border-line px-6 py-5">
          <h2 className="font-display text-2xl">Your bag <span className="font-sans text-sm text-muted">({t.count})</span></h2>
          <button onClick={() => ui.set({ cartOpen: false })} aria-label="Close bag" className="grid size-9 place-items-center rounded-full hover:bg-cream"><X size={18} /></button>
        </div>
        {t.count > 0 && (
          <div className="border-b border-line px-6 py-4">
            <p className="mb-2 flex items-center gap-2 text-xs">
              <Truck size={14} />
              {t.toFree > 0 ? <>You&apos;re <b>{money(t.toFree)}</b> away from free delivery</> : <b className="text-ok">You&apos;ve unlocked free delivery!</b>}
            </p>
            <div className="h-1.5 overflow-hidden rounded-full bg-sand"><div className="h-full rounded-full bg-ink transition-all duration-700" style={{ width: `${pct}%` }} /></div>
          </div>
        )}
        <div className="flex-1 overflow-y-auto px-6">
          {t.lines.length === 0 ? (
            <div className="grid h-full place-items-center text-center">
              <div>
                <ShoppingBag className="mx-auto mb-4 text-muted" size={40} strokeWidth={1.2} />
                <p className="font-display text-xl">Your bag is empty</p>
                <p className="mt-1 text-sm text-muted">Discover our newest arrivals.</p>
                <Link href="/shop?collection=new" onClick={() => ui.set({ cartOpen: false })} className="btn-dark mt-6">Shop new in</Link>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {t.lines.map((l) => (
                <li key={l.key} className="flex gap-4 py-5">
                  <Link href={`/product/${l.product.slug}`} onClick={() => ui.set({ cartOpen: false })} className="h-28 w-22 shrink-0 overflow-hidden rounded-xl bg-cream">
                    <GarmentImage product={l.product} color={l.color} />
                  </Link>
                  <div className="flex flex-1 flex-col">
                    <div className="flex justify-between gap-2">
                      <p className="text-sm font-medium">{l.product.name}</p>
                      <button onClick={() => s.removeFromCart(l.key)} aria-label="Remove" className="text-muted hover:text-ink"><X size={15} /></button>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">{l.color} · {l.size}</p>
                    <div className="mt-auto flex items-center justify-between">
                      <div className="flex items-center rounded-full border border-line">
                        <button className="grid size-8 place-items-center" onClick={() => s.setQty(l.key, l.qty - 1)} aria-label="Decrease"><Minus size={13} /></button>
                        <span className="w-6 text-center text-sm">{l.qty}</span>
                        <button className="grid size-8 place-items-center" onClick={() => s.setQty(l.key, l.qty + 1)} aria-label="Increase"><Plus size={13} /></button>
                      </div>
                      <p className="text-sm font-semibold">{money(l.product.price * l.qty)}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        {t.lines.length > 0 && (
          <div className="space-y-3 border-t border-line px-6 py-5">
            <div className="flex justify-between text-sm"><span>Subtotal</span><span className="font-semibold">{money(t.subtotal)}</span></div>
            {t.discount > 0 && <div className="flex justify-between text-sm text-ok"><span>Discount ({s.coupon})</span><span>-{money(t.discount)}</span></div>}
            <p className="text-xs text-muted">Shipping and discount codes calculated at checkout.</p>
            <Link href="/checkout" onClick={() => ui.set({ cartOpen: false })} className="btn-dark w-full py-4">{`Checkout · ${money(t.total)}`}</Link>
            <Link href="/cart" onClick={() => ui.set({ cartOpen: false })} className="btn-light w-full">View bag</Link>
          </div>
        )}
      </aside>
    </div>
  );
}
