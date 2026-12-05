"use client";
import { market } from "@/lib/market";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useStore, useUI } from "@/lib/store";
import { Drawer, PageHeader, Table } from "@/components/admin/ui";
import type { Coupon } from "@/lib/types";
import { cn, fmtDate, money } from "@/lib/utils";

export default function DiscountsPage() {
  const s = useStore();
  const notify = useUI((u) => u.notify);
  const [edit, setEdit] = useState<Coupon | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [err, setErr] = useState("");
  const save = () => {
    if (!edit) return;
    if (!/^[A-Z0-9]{3,20}$/.test(edit.code)) return setErr("Code must be 3–20 letters or digits");
    if (isNew && s.coupons.some((c) => c.code === edit.code)) return setErr("Code already exists");
    if (edit.type === "percent" && (edit.value <= 0 || edit.value > 90)) return setErr("Percent must be 1–90");
    s.upsertCoupon(edit);
    notify("Discount saved");
    setEdit(null);
  };
  return (
    <>
      <PageHeader title="Discounts" sub="Coupon codes customers can apply in the bag and at checkout.">
        <button className="btn-dark py-2" onClick={() => { setIsNew(true); setErr(""); setEdit({ code: "", type: "percent", value: 10, minOrder: 0, active: true, used: 0 }); }}><Plus size={15} /> Create discount</button>
      </PageHeader>
      <Table head={["Code", "Discount", "Minimum order", "Used", "Expires", "Status", ""]}>
        {s.coupons.map((c) => (
          <tr key={c.code} className="cursor-pointer hover:bg-cream/50" onClick={() => { setIsNew(false); setErr(""); setEdit(c); }}>
            <td className="px-4 py-3 font-mono font-semibold">{c.code}</td>
            <td className="px-4">{c.type === "percent" ? `${c.value}% off` : c.type === "fixed" ? `${money(c.value)} off` : "Free shipping"}</td>
            <td className="px-4">{c.minOrder ? money(c.minOrder) : "None"}</td>
            <td className="px-4">{c.used}{c.usageLimit ? ` / ${c.usageLimit}` : ""}</td>
            <td className="px-4 text-xs text-muted">{c.expiresAt ? fmtDate(c.expiresAt) : "Never"}</td>
            <td className="px-4" onClick={(e) => e.stopPropagation()}><button onClick={() => s.upsertCoupon({ ...c, active: !c.active })} className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-medium", c.active ? "bg-emerald-50 text-emerald-800" : "bg-neutral-100 text-neutral-600")}>{c.active ? "Active" : "Inactive"}</button></td>
            <td className="px-4" onClick={(e) => e.stopPropagation()}><button className="text-sale" onClick={() => confirm(`Delete ${c.code}?`) && s.deleteCoupon(c.code)} aria-label="Delete"><Trash2 size={15} /></button></td>
          </tr>
        ))}
      </Table>
      <Drawer open={!!edit} onClose={() => setEdit(null)} title={isNew ? "Create discount" : `Edit ${edit?.code}`}>
        {edit && (
          <div className="space-y-4">
            <div><label className="label">Code</label><input className="input font-mono" disabled={!isNew} value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase().replace(/\s/g, "") })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Type</label><select className="input" value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value as Coupon["type"] })}><option value="percent">Percentage</option><option value="fixed">Fixed amount</option><option value="shipping">Free shipping</option></select></div>
              {edit.type !== "shipping" && <div><label className="label">{edit.type === "percent" ? "Percent" : "Amount ({market().currency})"}</label><input type="number" className="input" value={edit.value} onChange={(e) => setEdit({ ...edit, value: +e.target.value })} /></div>}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Minimum order ({market().currency})</label><input type="number" className="input" value={edit.minOrder} onChange={(e) => setEdit({ ...edit, minOrder: +e.target.value })} /></div>
              <div><label className="label">Usage limit</label><input type="number" className="input" placeholder="Unlimited" value={edit.usageLimit ?? ""} onChange={(e) => setEdit({ ...edit, usageLimit: e.target.value ? +e.target.value : undefined })} /></div>
            </div>
            <div><label className="label">Expires</label><input type="date" className="input" value={edit.expiresAt?.slice(0, 10) ?? ""} onChange={(e) => setEdit({ ...edit, expiresAt: e.target.value ? new Date(e.target.value).toISOString() : undefined })} /></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-black" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> Active</label>
            {err && <p className="text-sm text-sale">{err}</p>}
            <button className="btn-dark" onClick={save}>Save discount</button>
          </div>
        )}
      </Drawer>
    </>
  );
}
