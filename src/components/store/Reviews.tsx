"use client";
import { useState } from "react";
import { BadgeCheck, Star } from "lucide-react";
import { useStore, useUI } from "@/lib/store";
import type { Product, Review } from "@/lib/types";
import { Stars } from "@/components/ui/Stars";
import { cn, fmtDate } from "@/lib/utils";

export function Reviews({ product }: { product: Product }) {
  const all = useStore((s) => s.reviews);
  const user = useStore((s) => s.user);
  const addReview = useStore((s) => s.addReview);
  const notify = useUI((u) => u.notify);
  const reviews = all.filter((r) => r.productId === product.id && r.approved);
  const [filter, setFilter] = useState<number | null>(null);
  const [sort, setSort] = useState<"new" | "high" | "low">("new");
  const [writing, setWriting] = useState(false);
  const [form, setForm] = useState({ rating: 5, title: "", body: "", name: user?.name ?? "", fit: "true" as Review["fit"] });
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0;
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, c: reviews.filter((r) => r.rating === n).length }));
  const fit = { small: reviews.filter((r) => r.fit === "small").length, true: reviews.filter((r) => r.fit === "true").length, large: reviews.filter((r) => r.fit === "large").length };
  const fitPos = reviews.length ? ((fit.large - fit.small) / reviews.length) * 50 + 50 : 50;
  let list = filter ? reviews.filter((r) => r.rating === filter) : reviews;
  list = [...list].sort((a, b) => (sort === "new" ? b.createdAt.localeCompare(a.createdAt) : sort === "high" ? b.rating - a.rating : a.rating - b.rating));

  return (
    <section id="reviews" className="mt-24 scroll-mt-28 border-t border-line pt-16">
      <div className="grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h2 className="font-display text-3xl md:text-4xl">Customer reviews</h2>
          <div className="mt-6 flex items-center gap-4">
            <p className="font-display text-6xl">{avg ? avg.toFixed(1) : "–"}</p>
            <div><Stars value={avg} size={16} /><p className="mt-1 text-xs text-muted">{`Based on ${reviews.length} reviews`}</p></div>
          </div>
          <div className="mt-6 space-y-2">
            {dist.map(({ n, c }) => (
              <button key={n} onClick={() => setFilter(filter === n ? null : n)} className={cn("flex w-full items-center gap-3 text-xs", filter === n && "font-semibold")}>
                <span className="w-8">{n} <Star size={10} className="inline fill-ink" /></span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sand"><span className="block h-full bg-ink" style={{ width: `${reviews.length ? (c / reviews.length) * 100 : 0}%` }} /></span>
                <span className="w-6 text-end text-muted">{c}</span>
              </button>
            ))}
          </div>
          <div className="mt-8">
            <p className="mb-2 text-xs font-semibold">How it fits</p>
            <div className="relative h-1.5 rounded-full bg-sand"><span className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-ink shadow" style={{ left: `${fitPos}%` }} /></div>
            <div className="mt-2 flex justify-between text-[11px] text-muted"><span>Runs small</span><span>True to size</span><span>Runs large</span></div>
          </div>
          <button onClick={() => setWriting(!writing)} className="btn-dark mt-8 w-full">Write a review</button>
        </div>
        <div className="lg:col-span-8">
          {writing && (
            <form
              className="mb-10 space-y-4 rounded-3xl bg-cream p-6"
              onSubmit={(e) => {
                e.preventDefault();
                if (!form.name.trim() || !form.body.trim()) return notify("Please add your name and review");
                addReview({ productId: product.id, ...form });
                setWriting(false);
                setForm({ ...form, title: "", body: "" });
                notify("Thanks! Your review will appear after moderation");
              }}
            >
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button type="button" key={n} onClick={() => setForm({ ...form, rating: n })} aria-label={`${n} stars`}><Star size={26} className={n <= form.rating ? "fill-ink text-ink" : "text-neutral-300"} /></button>
                ))}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <input className="input" placeholder="Your name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <select className="input" value={form.fit} onChange={(e) => setForm({ ...form, fit: e.target.value as Review["fit"] })}>
                  <option value="small">Runs small</option><option value="true">True to size</option><option value="large">Runs large</option>
                </select>
              </div>
              <input className="input" placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <textarea className="input min-h-28" placeholder="Tell others about the fabric, fit and colour" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
              <button className="btn-dark">Submit review</button>
            </form>
          )}
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm text-muted">{filter ? `${list.length} reviews with ${filter} stars` : `${list.length} reviews`}</p>
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="rounded-full border border-line px-3 py-1.5 text-xs" aria-label="Sort reviews">
              <option value="new">Most recent</option><option value="high">Highest rated</option><option value="low">Lowest rated</option>
            </select>
          </div>
          <ul className="divide-y divide-line">
            {list.map((r) => (
              <li key={r.id} className="py-6">
                <div className="flex items-center justify-between"><Stars value={r.rating} /><span className="text-xs text-muted">{fmtDate(r.createdAt)}</span></div>
                <p className="mt-2 font-semibold">{r.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{r.body}</p>
                <p className="mt-3 flex items-center gap-2 text-xs">
                  <b>{r.name}</b>
                  {r.verified && <span className="flex items-center gap-1 text-ok"><BadgeCheck size={13} /> Verified buyer</span>}
                  <span className="text-muted">{`· Fit: ${r.fit === "true" ? "True to size" : r.fit === "small" ? "Runs small" : "Runs large"}`}</span>
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
