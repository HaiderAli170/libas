"use client";
import { X } from "lucide-react";
import type { OrderStatus } from "@/lib/types";
import { STATUS_LABEL } from "@/lib/data";
import { cn } from "@/lib/utils";

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="font-display text-3xl">{title}</h1>{sub && <p className="mt-1 text-sm text-muted">{sub}</p>}</div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
export function Stat({ label, value, delta, hint }: { label: string; value: string; delta?: number; hint?: string }) {
  return (
    <div className="card p-5">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
      {delta !== undefined && <p className={cn("mt-1 text-xs", delta >= 0 ? "text-ok" : "text-sale")}>{delta >= 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(1)}% <span className="text-muted">vs previous 30 days</span></p>}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}
const TONE: Record<OrderStatus, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  confirmed: "bg-sky-50 text-sky-800 border-sky-200",
  packed: "bg-indigo-50 text-indigo-800 border-indigo-200",
  shipped: "bg-violet-50 text-violet-800 border-violet-200",
  "out-for-delivery": "bg-violet-50 text-violet-800 border-violet-200",
  delivered: "bg-emerald-50 text-emerald-800 border-emerald-200",
  cancelled: "bg-red-50 text-red-800 border-red-200",
  returned: "bg-neutral-100 text-neutral-700 border-neutral-200",
};
export function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap", TONE[status])}><span className="size-1.5 rounded-full bg-current" />{STATUS_LABEL[status]}</span>;
}
export function Drawer({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={cn("fixed inset-0 z-[60] overflow-hidden", open ? "visible" : "invisible")}>
      <div className={cn("absolute inset-0 bg-black/30 transition", open ? "opacity-100" : "opacity-0")} onClick={onClose} />
      <aside className={cn("absolute inset-y-0 right-0 flex w-full flex-col bg-white shadow-2xl transition-transform duration-500 ease-out-expo", wide ? "max-w-3xl" : "max-w-xl", open ? "translate-x-0" : "translate-x-full")}>
        <div className="flex items-center justify-between border-b border-line px-6 py-4"><h2 className="text-lg font-semibold">{title}</h2><button onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <div className="flex-1 overflow-y-auto p-6">{open && children}</div>
      </aside>
    </div>
  );
}
export function Table({ head, children }: { head: React.ReactNode[]; children: React.ReactNode }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-line text-left text-[11px] tracking-wide text-muted uppercase"><tr>{head.map((h, i) => <th key={i} className="px-4 py-3 font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}
export function exportCsv(name: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = `${name}.csv`;
  a.click();
}
