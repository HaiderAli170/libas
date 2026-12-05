"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BarChart3, Boxes, ExternalLink, LayoutDashboard, LogOut, Menu, MessageSquareText, Package, Percent, Settings, Shirt, Users, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const NAV = [
  ["/admin", LayoutDashboard, "Dashboard"],
  ["/admin/orders", Package, "Orders"],
  ["/admin/products", Shirt, "Products"],
  ["/admin/inventory", Boxes, "Inventory"],
  ["/admin/customers", Users, "Customers"],
  ["/admin/discounts", Percent, "Discounts"],
  ["/admin/reviews", MessageSquareText, "Reviews"],
  ["/admin/analytics", BarChart3, "Analytics"],
  ["/admin/settings", Settings, "Settings"],
] as const;

export function AdminShell({ children }: { children: React.ReactNode }) {
  const s = useStore();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  if (!s.hydrated) return <div className="grid min-h-screen place-items-center text-muted">Loading admin…</div>;
  if (!s.admin) return <AdminLogin />;
  const pending = s.orders.filter((o) => o.status === "pending").length;
  const reviews = s.reviews.filter((r) => !r.approved).length;
  const low = s.products.filter((p) => Object.values(p.stock).some((n) => n <= 3)).length;
  const badge: Record<string, number> = { "/admin/orders": pending, "/admin/reviews": reviews, "/admin/inventory": low };
  return (
    <div className="min-h-screen bg-[#fafaf9]" translate="no" dir="ltr">
      <aside className={cn("fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-line bg-white transition-transform lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex h-16 items-center justify-between px-6">
          <Link href="/admin" className="font-display text-xl tracking-[0.18em]">LIBAAS <span className="font-sans text-[10px] tracking-normal text-muted">ADMIN</span></Link>
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <nav className="flex-1 space-y-0.5 px-3 py-2">
          {NAV.map(([href, I, label]) => {
            const active = href === "/admin" ? path === "/admin" : path.startsWith(href);
            return (
              <Link key={href} href={href} onClick={() => setOpen(false)} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition", active ? "bg-ink text-white" : "text-neutral-600 hover:bg-cream")}>
                <I size={17} /> <span className="flex-1">{label}</span>
                {badge[href] > 0 && <span className={cn("rounded-full px-1.5 text-[10px] font-semibold", active ? "bg-white text-ink" : "bg-sale text-white")}>{badge[href]}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="space-y-1 border-t border-line p-3">
          <Link href="/" target="_blank" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-cream"><ExternalLink size={16} /> View store</Link>
          <button onClick={s.adminLogout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-cream"><LogOut size={16} /> Sign out</button>
        </div>
      </aside>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-line bg-white/90 px-6 backdrop-blur">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <p className="text-sm text-muted">{NAV.find(([h]) => (h === "/admin" ? path === h : path.startsWith(h)))?.[2]}</p>
          <div className="flex items-center gap-3 text-sm"><span className="grid size-8 place-items-center rounded-full bg-ink text-xs text-white">A</span><span className="hidden sm:inline">{s.admin.email}</span></div>
        </header>
        <main className="p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}

function AdminLogin() {
  const login = useStore((s) => s.adminLogin);
  const [f, setF] = useState({ email: "admin@libaas.pk", password: "" });
  const [err, setErr] = useState("");
  return (
    <div className="grid min-h-screen place-items-center bg-cream p-6">
      <form onSubmit={(e) => { e.preventDefault(); if (!login(f.email, f.password)) setErr("Invalid credentials"); }} className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-8 shadow-xl">
        <p className="font-display text-3xl tracking-[0.18em]">LIBAAS</p>
        <p className="text-sm text-muted">Sign in to the admin dashboard</p>
        <input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="Email" />
        <input className="input" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder="Password" autoFocus />
        {err && <p className="text-sm text-sale">{err}</p>}
        <button className="btn-dark w-full">Sign in</button>
        <p className="text-center text-xs text-muted">Demo: admin@libaas.pk / admin123</p>
      </form>
    </div>
  );
}
