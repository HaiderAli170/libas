"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Banknote, Building2, CalendarClock, Check, CreditCard, Loader2, Lock, Smartphone, Truck, Wallet, Zap } from "lucide-react";
import { totals, useStore, useUI } from "@/lib/store";
import { PAYMENT_LABEL } from "@/lib/data";
import { market } from "@/lib/market";
import type { Address, PaymentMethod } from "@/lib/types";
import { GarmentImage } from "@/components/ui/GarmentImage";
import { CouponBox } from "./CartPage";
import { cn, deliveryWindow, money } from "@/lib/utils";

const cardMode = { live: process.env.NEXT_PUBLIC_STRIPE_ENABLED === "1" };
const PAY_ICON: Record<PaymentMethod, typeof Banknote> = { cod: Banknote, card: CreditCard, jazzcash: Smartphone, easypaisa: Smartphone, bank: Building2, mada: CreditCard, applepay: Wallet, stcpay: Smartphone, tabby: CalendarClock, tamara: CalendarClock };
const CARD_FORM: PaymentMethod[] = ["card", "mada"];
/** methods that are simulated in demo mode (no provider keys wired yet) */
const DEMO_APPROVE: PaymentMethod[] = ["applepay", "stcpay", "tabby", "tamara"];
const luhn = (n: string) => {
  const d = n.replace(/\D/g, "");
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let x = +d[d.length - 1 - i];
    if (i % 2) x = x * 2 > 9 ? x * 2 - 9 : x * 2;
    sum += x;
  }
  return d.length >= 13 && sum % 10 === 0;
};

async function postForm(action: string, fields: Record<string, string>) {
  const f = document.createElement("form");
  f.method = "POST";
  f.action = action;
  Object.entries(fields).forEach(([k, v]) => {
    const i = document.createElement("input");
    i.type = "hidden";
    i.name = k;
    i.value = v;
    f.appendChild(i);
  });
  document.body.appendChild(f);
  f.submit();
}

export function Checkout() {
  const hydrated = useStore((s) => s.hydrated);
  if (!hydrated) return <div className="container-x py-24 text-center text-muted">Loading checkout…</div>;
  return <CheckoutForm />;
}

function CheckoutForm() {
  const s = useStore();
  const ui = useUI();
  const router = useRouter();
  const sp = useSearchParams();
  const user = s.customers.find((c) => c.email === s.user?.email);
  const [addr, setAddr] = useState<Address>(() => {
    const base: Address = { fullName: "", phone: "", email: "", city: market().defaultCity, province: market().defaultRegion, address: "", postalCode: "" };
    if (!user) return base;
    const a = user.addresses[0];
    return { ...base, ...(a ?? {}), fullName: a?.fullName ?? user.name, email: user.email, phone: a?.phone ?? user.phone };
  });
  const [method, setMethod] = useState<"standard" | "express">("standard");
  const M = market();
  const [pay, setPay] = useState<PaymentMethod>(M.payments[0]);
  const [card, setCard] = useState({ number: "", exp: "", cvc: "", name: "" });
  const [wallet, setWallet] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [save, setSave] = useState(true);
  const t = totals(s, method, pay);

  if (s.hydrated && t.lines.length === 0) {
    return (
      <div className="container-x py-32 text-center">
        <p className="font-display text-3xl">Your bag is empty</p>
        <Link href="/shop" className="btn-dark mt-6">Continue shopping</Link>
      </div>
    );
  }

  const validate = () => {
    const e: Record<string, string> = {};
    if (addr.fullName.trim().length < 3) e.fullName = "Enter your full name";
    if (!/^\S+@\S+\.\S+$/.test(addr.email)) e.email = "Enter a valid email";
    if (!M.phone.re.test(addr.phone.replace(/[\s-]/g, ""))) e.phone = M.phone.hint;
    if (addr.address.trim().length < 8) e.address = "Enter your complete address";
    if (CARD_FORM.includes(pay) && !cardMode.live) {
      if (!luhn(card.number)) e.card = "Card number is invalid";
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(card.exp)) e.exp = "MM/YY";
      if (!/^\d{3,4}$/.test(card.cvc)) e.cvc = "CVC";
    }
    if (M.wallets.includes(pay) && !M.phone.re.test(wallet.replace(/[\s-]/g, ""))) e.wallet = "Enter your wallet mobile number";
    setErrors(e);
    if (Object.keys(e).length) document.querySelector("[data-err]")?.scrollIntoView({ behavior: "smooth", block: "center" });
    return !Object.keys(e).length;
  };

  const place = async () => {
    if (!validate()) return;
    setBusy(true);
    if (s.user && save) s.saveAddress(addr);
    const order = s.placeOrder({ address: addr, payment: pay, shippingMethod: method, notes });
    try {
      if (CARD_FORM.includes(pay)) {
        const r = await fetch("/api/payments/stripe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId: order.id, currency: M.currency.toLowerCase(), email: addr.email, lines: order.lines, shipping: order.shipping, discount: order.discount }) }).then((r) => r.json());
        if (r.url) return window.location.assign(r.url);
        await new Promise((r) => setTimeout(r, 1400)); // demo processing
        s.updateOrder(order.id, { paymentStatus: "paid" });
      }
      if (pay === "jazzcash" || pay === "easypaisa") {
        const r = await fetch(`/api/payments/${pay}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId: order.id, amount: order.total, phone: wallet, email: addr.email }) }).then((r) => r.json());
        if (r.action) return void postForm(r.action, r.fields);
        await new Promise((r) => setTimeout(r, 1800)); // demo: simulate wallet approval
        s.updateOrder(order.id, { paymentStatus: "paid" });
      }
      if (DEMO_APPROVE.includes(pay)) {
        await new Promise((r) => setTimeout(r, 1600)); // demo: simulate Apple Pay / STC Pay / Tabby / Tamara approval
        s.updateOrder(order.id, { paymentStatus: "paid" });
      }
    } catch {
      /* keep order, payment can be retried from order page */
    }
    ui.notify("Order placed successfully");
    router.push(`/order/${order.id}?new=1`);
  };

  const F = ({ k, label, type = "text", ph, span }: { k: keyof Address; label: string; type?: string; ph?: string; span?: boolean }) => (
    <div className={span ? "sm:col-span-2" : ""}>
      <label className="label" htmlFor={k}>{label}</label>
      <input id={k} type={type} className={cn("input", errors[k] && "border-sale")} placeholder={ph} value={addr[k] ?? ""} onChange={(e) => setAddr({ ...addr, [k]: e.target.value })} autoComplete={k === "fullName" ? "name" : k === "phone" ? "tel" : k === "email" ? "email" : k === "address" ? "street-address" : undefined} />
      {errors[k] && <p data-err className="mt-1 text-xs text-sale">{errors[k]}</p>}
    </div>
  );

  return (
    <div className="bg-cream/60">
      <div className="container-x grid gap-10 py-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-4xl">Checkout</h1>
            <p className="flex items-center gap-1.5 text-xs text-muted"><Lock size={13} /> SSL secured</p>
          </div>
          {sp.get("cancelled") && <p className="rounded-xl bg-sale/10 p-3 text-sm text-sale">Card payment was cancelled. You can try again or choose another method.</p>}
          {!s.user && <p className="rounded-2xl bg-white p-4 text-sm">Checking out as a guest. <Link href="/account/login?next=/checkout" className="font-semibold underline">Sign in</Link> for faster checkout and order history.</p>}

          <Step n={1} title="Contact & delivery address">
            <div className="grid gap-4 sm:grid-cols-2">
              {F({ k: "fullName", label: "Full name", ph: M.code === "sa" ? "Noura Al-Qahtani" : "Ayesha Khan" })}
              {F({ k: "phone", label: "Mobile number", type: "tel", ph: M.phone.example })}
              {F({ k: "email", label: "Email (for order updates)", type: "email", ph: "you@example.com", span: true })}
              {F({ k: "address", label: "Address", ph: "House, street, block, area", span: true })}
              <div>
                <label className="label" htmlFor="city">City</label>
                <select id="city" className="input" value={addr.city} onChange={(e) => setAddr({ ...addr, city: e.target.value })}>{M.cities.map((c) => <option key={c} value={c}>{c}</option>)}</select>
              </div>
              <div>
                <label className="label" htmlFor="province">{M.regionLabel}</label>
                <select id="province" className="input" value={addr.province} onChange={(e) => setAddr({ ...addr, province: e.target.value })}>{M.regions.map((c) => <option key={c} value={c}>{c}</option>)}</select>
              </div>
              {F({ k: "postalCode", label: "Postal code (optional)", ph: M.code === "sa" ? "42311" : "54000" })}
            </div>
            {s.user && <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={save} onChange={() => setSave(!save)} className="accent-black" /> Save this address to my account</label>}
          </Step>

          <Step n={2} title="Delivery method">
            <div className="grid gap-3 sm:grid-cols-2">
              {([["standard", Truck, "Standard", deliveryWindow(addr.city), t.subtotal >= s.settings.freeShippingThreshold ? "Free" : money(s.settings.standardShipping)], ["express", Zap, "Express", deliveryWindow(addr.city, true), money(s.settings.expressShipping)]] as const).map(([k, I, a, b, c]) => (
                <button key={k} onClick={() => setMethod(k)} className={cn("flex items-start gap-3 rounded-2xl border bg-white p-4 text-start transition", method === k ? "border-ink ring-1 ring-ink" : "border-line")}>
                  <I size={18} className="mt-0.5" />
                  <span className="flex-1"><span className="block text-sm font-semibold">{a}</span><span className="text-xs text-muted">{b}</span></span>
                  <span className="text-sm font-semibold">{c}</span>
                </button>
              ))}
            </div>
          </Step>

          <Step n={3} title="Payment">
            <div className="space-y-3">
              {M.payments.filter((p) => s.settings.payments[p]).map((p) => {
                const I = PAY_ICON[p];
                return (
                  <div key={p} className={cn("overflow-hidden rounded-2xl border bg-white transition", pay === p ? "border-ink ring-1 ring-ink" : "border-line")}>
                    <button onClick={() => setPay(p)} className="flex w-full items-center gap-3 p-4 text-start">
                      <span className={cn("grid size-5 place-items-center rounded-full border", pay === p ? "border-ink bg-ink text-white" : "border-line")}>{pay === p && <Check size={12} />}</span>
                      <I size={18} />
                      <span className="flex-1 text-sm font-semibold">{PAYMENT_LABEL[p]}</span>
                      <span className="text-[11px] text-muted">{payHint(p, t.total)}</span>
                    </button>
                    {pay === p && (
                      <div className="border-t border-line bg-cream/50 p-4 text-sm">
                        {p === "cod" && <p className="text-muted">Pay in cash when your order arrives.{s.settings.codFee > 0 && ` A COD fee of ${money(s.settings.codFee)} applies.`} Our team may call to confirm your order.</p>}
                        {CARD_FORM.includes(p) && cardMode.live && <p className="text-muted">You’ll be redirected to Stripe’s secure payment page to enter your card details.</p>}
                        {CARD_FORM.includes(p) && !cardMode.live && (
                          <div className="grid grid-cols-2 gap-3">
                            <div className="col-span-2"><input className={cn("input", errors.card && "border-sale")} inputMode="numeric" placeholder="Card number" value={card.number} onChange={(e) => setCard({ ...card, number: e.target.value.replace(/[^\d]/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ") })} autoComplete="cc-number" />{errors.card && <p data-err className="mt-1 text-xs text-sale">{errors.card}</p>}</div>
                            <input className={cn("input", errors.exp && "border-sale")} placeholder="MM/YY" value={card.exp} onChange={(e) => setCard({ ...card, exp: e.target.value.replace(/[^\d]/g, "").slice(0, 4).replace(/(\d{2})(?=\d)/, "$1/") })} autoComplete="cc-exp" />
                            <input className={cn("input", errors.cvc && "border-sale")} placeholder="CVC" value={card.cvc} onChange={(e) => setCard({ ...card, cvc: e.target.value.replace(/\D/g, "").slice(0, 4) })} autoComplete="cc-csc" />
                            <p className="col-span-2 text-[11px] text-muted">With a Stripe key configured you’ll be redirected to Stripe’s secure page. In demo mode use 4242 4242 4242 4242, any future date and any CVC.</p>
                          </div>
                        )}
                        {M.wallets.includes(p) && (
                          <div>
                            <input className={cn("input", errors.wallet && "border-sale")} inputMode="tel" placeholder={`${PAYMENT_LABEL[p]} account number (${M.phone.example})`} value={wallet} onChange={(e) => setWallet(e.target.value)} />
                            {errors.wallet && <p data-err className="mt-1 text-xs text-sale">{errors.wallet}</p>}
                            <p className="mt-2 text-[11px] text-muted">You’ll be asked to approve the payment in your {PAYMENT_LABEL[p]} app or with your MPIN.</p>
                          </div>
                        )}
                        {p === "bank" && <p className="text-muted"><span>Transfer the total to</span> <b className="ltr-nums">{M.bankDetails}</b><span>. Send the receipt on WhatsApp with your order number. Orders ship once payment is confirmed.</span></p>}
                        {p === "applepay" && <p className="text-muted">Confirm with Face ID or Touch ID on your Apple device. Demo mode: the payment is simulated.</p>}
                        {(p === "tabby" || p === "tamara") && <p className="text-muted">{p === "tabby" ? "Split your order into 4 interest-free payments. You’ll confirm on Tabby." : "Pay later or split into 3 payments. You’ll confirm on Tamara."} Demo mode: approval is simulated.</p>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <textarea className="input mt-4 min-h-20" placeholder="Order notes (optional): landmark, preferred delivery time…" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Step>
        </div>

        <aside className="lg:col-span-5">
          <div className="card sticky top-28 space-y-5 p-6">
            <h2 className="font-display text-2xl">Order summary</h2>
            <ul className="max-h-72 space-y-4 overflow-y-auto pe-1">
              {t.lines.map((l) => (
                <li key={l.key} className="flex items-center gap-3">
                  <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-cream">
                    <GarmentImage product={l.product} color={l.color} />
                    <span className="absolute -top-0 -end-0 grid size-5 place-items-center rounded-full bg-ink text-[10px] text-white">{l.qty}</span>
                  </div>
                  <div className="flex-1 text-sm"><p className="font-medium">{l.product.name}</p><p className="text-xs text-muted">{l.color} · {l.size}</p></div>
                  <p className="text-sm">{money(l.product.price * l.qty)}</p>
                </li>
              ))}
            </ul>
            <CouponBox />
            <div className="space-y-2 border-t border-line pt-4 text-sm">
              <div className="flex justify-between"><span>Subtotal</span><span>{money(t.subtotal)}</span></div>
              {t.discount > 0 && <div className="flex justify-between text-ok"><span>Discount</span><span>-{money(t.discount)}</span></div>}
              <div className="flex justify-between"><span>{`Delivery (${method === "express" ? "Express" : "Standard"})`}</span><span>{t.shipping === 0 ? "Free" : money(t.shipping)}</span></div>
              {t.codFee > 0 && <div className="flex justify-between"><span>COD fee</span><span>{money(t.codFee)}</span></div>}
            </div>
            <div className="flex justify-between border-t border-line pt-4 text-xl font-semibold"><span>Total</span><span>{money(t.total)}</span></div>
            {M.vatNote && <p className="-mt-3 text-end text-[11px] text-muted">{M.vatNote}</p>}
            <button onClick={place} disabled={busy} className="btn-dark w-full py-4 text-base">
              {busy ? <><Loader2 size={16} className="animate-spin" /> {pay === "cod" ? "Placing order…" : "Processing payment…"}</> : pay === "cod" ? `Place order · ${money(t.total)}` : `Pay ${money(t.total)}`}
            </button>
            <p className="text-center text-[11px] text-muted">By placing your order you agree to our <Link href="/help/terms" className="underline">Terms</Link> and <Link href="/help/privacy" className="underline">Privacy Policy</Link>.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function payHint(p: PaymentMethod, total: number) {
  switch (p) {
    case "cod": return "Pay at your door";
    case "card": return market().code === "sa" ? "Visa · Mastercard" : "Visa · Mastercard · UnionPay";
    case "mada": return "Saudi debit cards";
    case "applepay": return "Face ID / Touch ID";
    case "tabby": return `4 × ${money(total / 4)}`;
    case "tamara": return "Pay in 30 days";
    case "bank": return market().code === "sa" ? "IBAN transfer" : "IBFT / Raast";
    default: return "Mobile wallet";
  }
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="card p-6">
      <h2 className="mb-5 flex items-center gap-3 text-lg font-semibold"><span className="grid size-7 place-items-center rounded-full bg-ink text-xs text-white">{n}</span>{title}</h2>
      {children}
    </section>
  );
}
