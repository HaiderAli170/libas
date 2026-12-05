"use client";
import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { useStore } from "@/lib/store";
import { Drawer, PageHeader, StatusBadge, Table, exportCsv } from "@/components/admin/ui";
import { valid } from "@/lib/analytics";
import { cn, fmtDate, money } from "@/lib/utils";
import type { Customer } from "@/lib/types";

export default function CustomersPage() {
  const s = useStore();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Customer | null>(null);
  const rows = useMemo(() => s.customers.map((c) => {
    const os = s.orders.filter((o) => o.customerEmail === c.email);
    const spent = os.filter(valid).reduce((a, o) => a + o.total, 0);
    return { c, orders: os.length, spent, last: os[0]?.createdAt, segment: spent > 40000 ? "VIP" : os.length > 1 ? "Repeat" : os.length ? "New" : "Lead" };
  }).filter((r) => !q || (r.c.name + r.c.email + r.c.phone + r.c.city).toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.spent - a.spent), [s.customers, s.orders, q]);
  const cur = open ? s.customers.find((c) => c.id === open.id) : undefined;
  return (
    <>
      <PageHeader title="Customers" sub={`${s.customers.length} customers`}>
        <button className="btn-light py-2" onClick={() => exportCsv("customers", [["Name", "Email", "Phone", "City", "Orders", "Spent"], ...rows.map((r) => [r.c.name, r.c.email, r.c.phone, r.c.city, r.orders, r.spent])])}><Download size={15} /> Export</button>
      </PageHeader>
      <div className="relative mb-4"><Search size={15} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" /><input className="input py-2.5 pl-10" placeholder="Search name, email, phone, city" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <Table head={["Customer", "City", "Segment", "Orders", "Total spent", "Last order", "Status"]}>
        {rows.map((r) => (
          <tr key={r.c.id} className="cursor-pointer hover:bg-cream/50" onClick={() => setOpen(r.c)}>
            <td className="px-4 py-3"><div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-full bg-sand text-xs font-semibold">{r.c.name.split(" ").map((x) => x[0]).join("").slice(0, 2)}</span><div><p className="font-medium">{r.c.name}</p><p className="text-xs text-muted">{r.c.email}</p></div></div></td>
            <td className="px-4 text-xs">{r.c.city || "–"}</td>
            <td className="px-4"><span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", r.segment === "VIP" ? "bg-amber-100 text-amber-900" : "bg-cream")}>{r.segment}</span></td>
            <td className="px-4">{r.orders}</td>
            <td className="px-4 font-medium">{money(r.spent)}</td>
            <td className="px-4 text-xs text-muted">{r.last ? fmtDate(r.last) : "–"}</td>
            <td className="px-4 text-xs">{r.c.blocked ? <span className="text-sale">Blocked</span> : "Active"}</td>
          </tr>
        ))}
      </Table>
      <Drawer open={!!cur} onClose={() => setOpen(null)} title={cur?.name ?? ""}>
        {cur && (
          <div className="space-y-5 text-sm">
            <div className="rounded-2xl bg-cream p-4"><p>{cur.email}</p><p>{cur.phone}</p><p className="text-muted">{cur.city} · customer since {fmtDate(cur.createdAt)}</p></div>
            <button className={cn("btn py-2", cur.blocked ? "btn-dark" : "border border-red-200 text-sale")} onClick={() => s.toggleCustomerBlocked(cur.id)}>{cur.blocked ? "Unblock customer" : "Block customer"}</button>
            <p className="font-semibold">Orders</p>
            <ul className="divide-y divide-line rounded-2xl border border-line">
              {s.orders.filter((o) => o.customerEmail === cur.email).map((o) => (
                <li key={o.id} className="flex items-center justify-between p-3"><a href={`/admin/orders?open=${o.id}`} className="font-medium underline">#{o.id}</a><span className="text-xs text-muted">{fmtDate(o.createdAt)}</span><StatusBadge status={o.status} /><span>{money(o.total)}</span></li>
              ))}
            </ul>
          </div>
        )}
      </Drawer>
    </>
  );
}
