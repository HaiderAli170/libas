"use client";
import { market } from "@/lib/market";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { useStore, useUI } from "@/lib/store";
import { PageHeader } from "@/components/admin/ui";
import { PAYMENT_LABEL } from "@/lib/data";
import type { StoreSettings } from "@/lib/types";

export default function SettingsPage() {
  const s = useStore();
  const notify = useUI((u) => u.notify);
  const [f, setF] = useState<StoreSettings>(s.settings);
  const num = (k: keyof StoreSettings) => <input type="number" className="input" value={f[k] as number} onChange={(e) => setF({ ...f, [k]: +e.target.value })} />;
  const txt = (k: keyof StoreSettings) => <input className="input" value={f[k] as string} onChange={(e) => setF({ ...f, [k]: e.target.value })} />;
  return (
    <>
      <PageHeader title="Settings">
        <button className="btn-dark py-2" onClick={() => { s.updateSettings(f); notify("Settings saved"); }}>Save settings</button>
      </PageHeader>
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="card space-y-4 p-6">
          <p className="font-semibold">Store</p>
          <div><label className="label">Store name</label>{txt("storeName")}</div>
          <div><label className="label">Announcement bar</label>{txt("announcement")}</div>
          <div className="grid grid-cols-2 gap-3"><div><label className="label">Support phone</label>{txt("supportPhone")}</div><div><label className="label">Support email</label>{txt("supportEmail")}</div></div>
          <div><label className="label">WhatsApp number (intl, no +)</label>{txt("whatsapp")}</div>
        </section>
        <section className="card space-y-4 p-6">
          <p className="font-semibold">Shipping</p>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Free shipping over ({market().currency})</label>{num("freeShippingThreshold")}</div>
            <div><label className="label">Standard rate ({market().currency})</label>{num("standardShipping")}</div>
            <div><label className="label">Express rate ({market().currency})</label>{num("expressShipping")}</div>
            <div><label className="label">COD fee ({market().currency})</label>{num("codFee")}</div>
          </div>
        </section>
        <section className="card space-y-3 p-6">
          <p className="font-semibold">Payment methods</p>
          {market().payments.map((p) => (
            <label key={p} className="flex items-center justify-between rounded-xl border border-line p-3 text-sm">
              {PAYMENT_LABEL[p]}
              <input type="checkbox" className="size-4 accent-black" checked={!!f.payments[p]} onChange={(e) => setF({ ...f, payments: { ...f.payments, [p]: e.target.checked } })} />
            </label>
          ))}
          <p className="text-xs text-muted">{market().code === "sa" ? "Live gateways (mada, Apple Pay, STC Pay, Tabby, Tamara) are connected through a Saudi payment provider such as Moyasar, HyperPay or Tap." : "Live gateways are enabled with environment variables: STRIPE_SECRET_KEY, JAZZCASH_MERCHANT_ID / PASSWORD / INTEGRITY_SALT, EASYPAISA_STORE_ID / HASH_KEY."} Without them, payments run in demo mode.</p>
        </section>
        <section className="card space-y-3 p-6">
          <p className="font-semibold">Demo data</p>
          <p className="text-sm text-muted">This build stores data in the browser so it runs with no backend. Reset restores the sample catalogue, orders and customers.</p>
          <button className="btn-light py-2 text-sale" onClick={() => { if (confirm("Reset all store data to the demo seed?")) { s.resetDemo(); setF(useStore.getState().settings); notify("Demo data restored"); } }}><RotateCcw size={14} /> Reset demo data</button>
        </section>
      </div>
    </>
  );
}
