"use client";
import { useState } from "react";
import { Check, Trash2, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { PageHeader } from "@/components/admin/ui";
import { Stars } from "@/components/ui/Stars";
import { cn, fmtDate } from "@/lib/utils";

export default function ReviewsPage() {
  const s = useStore();
  const [tab, setTab] = useState<"pending" | "approved">("pending");
  const list = s.reviews.filter((r) => (tab === "pending" ? !r.approved : r.approved));
  return (
    <>
      <PageHeader title="Reviews" sub="Approve reviews before they appear on product pages." />
      <div className="mb-4 flex gap-2">
        {(["pending", "approved"] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={cn("chip capitalize", tab === t && "border-ink bg-ink text-white")}>{t} ({s.reviews.filter((r) => (t === "pending" ? !r.approved : r.approved)).length})</button>)}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {list.slice(0, 60).map((r) => {
          const p = s.products.find((p) => p.id === r.productId);
          return (
            <div key={r.id} className="card p-5">
              <div className="flex items-center justify-between"><Stars value={r.rating} /><span className="text-xs text-muted">{fmtDate(r.createdAt)}</span></div>
              <p className="mt-2 font-semibold">{r.title || "(no title)"}</p>
              <p className="mt-1 text-sm text-muted">{r.body}</p>
              <p className="mt-2 text-xs"><b>{r.name}</b> on <span className="underline">{p?.name}</span> {r.verified && <span className="text-ok">· Verified</span>}</p>
              <div className="mt-4 flex gap-2">
                {!r.approved ? <button className="btn-dark py-1.5 text-xs" onClick={() => s.moderateReview(r.id, true)}><Check size={13} /> Approve</button> : <button className="btn-light py-1.5 text-xs" onClick={() => s.moderateReview(r.id, false)}><X size={13} /> Unpublish</button>}
                <button className="btn-light py-1.5 text-xs text-sale" onClick={() => s.moderateReview(r.id, null)}><Trash2 size={13} /> Delete</button>
              </div>
            </div>
          );
        })}
        {list.length === 0 && <p className="text-sm text-muted">Nothing here.</p>}
      </div>
    </>
  );
}
