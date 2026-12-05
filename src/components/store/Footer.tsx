"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Truck, RotateCcw, ShieldCheck, Banknote, MessageCircle } from "lucide-react";
import { useStore, useUI } from "@/lib/store";

const COLS = [
  { t: "Shop", l: [["Women", "/shop?gender=women"], ["Men", "/shop?gender=men"], ["Unstitched", "/shop?category=unstitched"], ["New In", "/shop?collection=new"], ["Sale", "/shop?collection=sale"]] },
  { t: "Help", l: [["Track your order", "/track"], ["Shipping & delivery", "/help/shipping"], ["Returns & exchanges", "/help/returns"], ["Size guide", "/help/size-guide"], ["FAQs", "/help/faq"], ["Contact us", "/help/contact"]] },
  { t: "Company", l: [["About LIBAAS", "/help/about"], ["Virtual Try-On", "/try-on"], ["Privacy policy", "/help/privacy"], ["Terms of service", "/help/terms"]] },
];

export function Footer() {
  const s = useStore((s) => s.settings);
  const notify = useUI((u) => u.notify);
  const [email, setEmail] = useState("");
  return (
    <footer className="mt-24 border-t border-line bg-cream">
      <div className="container-x grid gap-6 border-b border-line py-10 sm:grid-cols-2 lg:grid-cols-4">
        {[
          [Truck, "Nationwide delivery", `Free over Rs ${s.freeShippingThreshold.toLocaleString()}`],
          [Banknote, "Cash on Delivery", "Pay when it arrives"],
          [RotateCcw, "7-day exchanges", "Hassle-free returns"],
          [ShieldCheck, "Secure payments", "Cards, JazzCash, Easypaisa"],
        ].map(([Icon, a, b]) => {
          const I = Icon as typeof Truck;
          return (
            <div key={a as string} className="flex items-center gap-4">
              <span className="grid size-11 place-items-center rounded-full bg-white"><I size={18} /></span>
              <div><p className="text-sm font-semibold">{a as string}</p><p className="text-xs text-muted">{b as string}</p></div>
            </div>
          );
        })}
      </div>
      <div className="container-x grid gap-12 py-16 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <p className="font-display text-3xl tracking-[0.18em]">LIBAAS</p>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">Contemporary Pakistani wear for men and women. Designed in Lahore, delivered across Pakistan and worldwide.</p>
          <form
            className="mt-6 flex max-w-sm overflow-hidden rounded-full border border-line bg-white"
            onSubmit={(e) => {
              e.preventDefault();
              if (!/^\S+@\S+\.\S+$/.test(email)) return notify("Please enter a valid email");
              setEmail("");
              notify("Subscribed! Check your inbox for 10% off");
            }}
          >
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email for 10% off your first order" className="flex-1 px-5 py-3 text-sm outline-none" aria-label="Email" />
            <button className="m-1 grid size-10 place-items-center rounded-full bg-ink text-white" aria-label="Subscribe"><ArrowRight size={16} /></button>
          </form>
        </div>
        {COLS.map((c) => (
          <div key={c.t} className="lg:col-span-2">
            <p className="eyebrow mb-4">{c.t}</p>
            <ul className="space-y-2.5 text-sm">
              {c.l.map(([a, h]) => (
                <li key={h}><Link href={h} className="hover:underline">{a}</Link></li>
              ))}
            </ul>
          </div>
        ))}
        <div className="lg:col-span-2">
          <p className="eyebrow mb-4">Customer care</p>
          <p className="text-sm">{s.supportPhone}</p>
          <p className="text-sm">{s.supportEmail}</p>
          <p className="mt-2 text-xs text-muted">Mon–Sat, 10am – 8pm PKT</p>
        </div>
      </div>
      <div className="container-x flex flex-col items-center justify-between gap-4 border-t border-line py-6 text-xs text-muted md:flex-row">
        <p>© 2026 LIBAAS. All rights reserved.</p>
        <div className="flex flex-wrap items-center gap-2">
          {["Visa", "Mastercard", "JazzCash", "Easypaisa", "COD", "UnionPay"].map((p) => (
            <span key={p} className="rounded-md border border-line bg-white px-2 py-1 text-[10px] font-semibold text-ink">{p}</span>
          ))}
        </div>
      </div>
      <a href={`https://wa.me/${s.whatsapp}`} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp" className="fixed right-5 bottom-5 z-40 grid size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-xl transition hover:scale-110">
        <MessageCircle size={24} />
      </a>
    </footer>
  );
}
