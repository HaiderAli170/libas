"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { LogOut, MapPin, Package, User, Heart } from "lucide-react";
import { useStore, useUI } from "@/lib/store";
import { STATUS_LABEL } from "@/lib/data";
import { cn, fmtDate, money } from "@/lib/utils";

export function AuthForm() {
  const s = useStore();
  const notify = useUI((u) => u.notify);
  const router = useRouter();
  const next = useSearchParams().get("next") ?? "/account";
  const [tab, setTab] = useState<"login" | "register">("login");
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "" });
  const [err, setErr] = useState("");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === "register") {
      if (f.name.trim().length < 2) return setErr("Enter your name");
      if (!/^\S+@\S+\.\S+$/.test(f.email)) return setErr("Enter a valid email");
      if (f.password.length < 6) return setErr("Password must be at least 6 characters");
    }
    const r = tab === "login" ? s.login(f.email, f.password) : s.register(f);
    if (!r.ok) return setErr(r.message);
    notify(r.message);
    router.push(next);
  };
  return (
    <div className="container-x grid min-h-[70vh] place-items-center py-16">
      <div className="w-full max-w-md">
        <h1 className="text-center font-display text-4xl">{tab === "login" ? "Welcome back" : "Create account"}</h1>
        <p className="mt-2 text-center text-sm text-muted">{tab === "login" ? "Sign in to track orders and checkout faster." : "Join for order history, saved addresses and early sale access."}</p>
        <div className="mt-8 flex rounded-full border border-line p-1">
          {(["login", "register"] as const).map((t) => <button key={t} onClick={() => { setTab(t); setErr(""); }} className={cn("flex-1 rounded-full py-2 text-sm", tab === t && "bg-ink text-white")}>{t === "login" ? "Sign in" : "Register"}</button>)}
        </div>
        <form onSubmit={submit} className="mt-6 space-y-4">
          {tab === "register" && (
            <>
              <input className="input" placeholder="Full name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" />
              <input className="input" placeholder="Mobile number" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} autoComplete="tel" />
            </>
          )}
          <input className="input" type="email" placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" />
          <input className="input" type="password" placeholder="Password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete={tab === "login" ? "current-password" : "new-password"} />
          {err && <p className="text-sm text-sale">{err}</p>}
          <button className="btn-dark w-full py-3.5">{tab === "login" ? "Sign in" : "Create account"}</button>
          {tab === "login" && <p className="text-center text-xs text-muted">Demo customer: ayesha.khan@example.com / demo</p>}
        </form>
      </div>
    </div>
  );
}

export function AccountDashboard() {
  const s = useStore();
  const router = useRouter();
  const [tab, setTab] = useState<"orders" | "addresses" | "profile">("orders");
  if (!s.hydrated) return <div className="container-x py-32 text-center text-muted">Loading…</div>;
  if (!s.user)
    return (
      <div className="container-x py-32 text-center">
        <p className="font-display text-3xl">Please sign in</p>
        <Link href="/account/login" className="btn-dark mt-6">Sign in</Link>
      </div>
    );
  const me = s.customers.find((c) => c.email === s.user!.email);
  const orders = s.orders.filter((o) => o.customerEmail === s.user!.email);
  return (
    <div className="container-x py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">My account</p>
          <h1 className="mt-1 font-display text-4xl md:text-5xl">Hello, {s.user.name.split(" ")[0]}</h1>
        </div>
        <button onClick={() => { s.logout(); router.push("/"); }} className="btn-light py-2"><LogOut size={15} /> Sign out</button>
      </div>
      <div className="mt-10 grid gap-10 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-2 lg:flex-col">
          {([["orders", Package, "Orders"], ["addresses", MapPin, "Addresses"], ["profile", User, "Profile"]] as const).map(([k, I, l]) => (
            <button key={k} onClick={() => setTab(k)} className={cn("flex items-center gap-3 rounded-xl px-4 py-3 text-sm", tab === k ? "bg-ink text-white" : "hover:bg-cream")}><I size={16} /> {l}</button>
          ))}
          <Link href="/wishlist" className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm hover:bg-cream"><Heart size={16} /> Wishlist ({s.wishlist.length})</Link>
        </nav>
        <div>
          {tab === "orders" && (
            orders.length === 0 ? <div className="rounded-3xl bg-cream p-12 text-center"><p className="font-display text-2xl">No orders yet</p><Link href="/shop" className="btn-dark mt-5">Start shopping</Link></div> : (
              <div className="overflow-hidden rounded-2xl border border-line">
                <table className="w-full text-sm">
                  <thead className="bg-cream text-start text-xs text-muted uppercase"><tr><th className="p-4">Order</th><th>Date</th><th>Status</th><th>Total</th><th /></tr></thead>
                  <tbody>
                    {orders.map((o) => (
                      <tr key={o.id} className="border-t border-line">
                        <td className="p-4 font-medium">#{o.id}</td><td>{fmtDate(o.createdAt)}</td>
                        <td><span className="rounded-full bg-cream px-2.5 py-1 text-xs">{STATUS_LABEL[o.status]}</span></td>
                        <td>{money(o.total)}</td><td className="pe-4 text-end"><Link href={`/order/${o.id}`} className="text-xs underline">View</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
          {tab === "addresses" && (
            <div className="grid gap-4 md:grid-cols-2">
              {me?.addresses.length ? me.addresses.map((a, i) => (
                <div key={i} className="card p-5 text-sm"><p className="font-semibold">{a.fullName}</p><p className="text-muted">{a.address}</p><p className="text-muted">{a.city}, {a.province}</p><p className="text-muted">{a.phone}</p>{i === 0 && <span className="mt-2 inline-block rounded-full bg-cream px-2 py-0.5 text-[11px]">Default</span>}</div>
              )) : <p className="text-sm text-muted">Addresses you use at checkout are saved here.</p>}
            </div>
          )}
          {tab === "profile" && me && (
            <div className="card max-w-lg space-y-3 p-6 text-sm">
              <p><span className="text-muted">Name:</span> {me.name}</p>
              <p><span className="text-muted">Email:</span> {me.email}</p>
              <p><span className="text-muted">Phone:</span> {me.phone || "–"}</p>
              <p><span className="text-muted">Member since:</span> {fmtDate(me.createdAt)}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
