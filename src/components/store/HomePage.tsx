"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ArrowRight, ArrowUpRight, Camera, ScanFace, Sparkles, Quote } from "lucide-react";
import { useStore, useUI } from "@/lib/store";
import { CATEGORY_META } from "@/lib/data";
import type { Category, Gender, Product } from "@/lib/types";
import { GarmentImage } from "@/components/ui/GarmentImage";
import { Counter, Magnetic, MaskReveal, Marquee, Reveal, SplitReveal, Tilt } from "@/components/ui/Motion";
import { ProductCard } from "./ProductCard";
import { cn, money } from "@/lib/utils";
import { market } from "@/lib/market";
import { canTryOn } from "@/lib/tryon/can-try-on";

export function HomePage() {
  const products = useStore((s) => s.products).filter((p) => p.active);
  return (
    <>
      <Hero products={products} />
      <CategoryMarquee />
      <ShopByCategory products={products} />
      <HorizontalRail title="New arrivals" eyebrow="Just landed" products={products.filter((p) => p.isNew)} href="/shop?collection=new" />
      <TryOnFeature products={products} />
      <Banner products={products} />
      <Bestsellers products={products} />
      <Testimonials />
    </>
  );
}

function Hero({ products }: { products: Product[] }) {
  const ref = useRef<HTMLElement>(null);
  const ui = useUI();
  const home = market().home;
  const picks = home.picks.map(([cat, g]) => products.find((p) => p.category === cat && (!g || p.gender === g))).filter(Boolean) as Product[];
  useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
      tl.from(".hero-card", { y: 120, opacity: 0, rotate: (i) => [-8, 6, -3][i], duration: 1.6, stagger: 0.12 }, 0.2)
        .from(".hero-fade", { y: 24, opacity: 0, duration: 1, stagger: 0.08 }, 0.6);
      gsap.to(".hero-card", { y: (i) => [-40, -90, -20][i], ease: "none", scrollTrigger: { trigger: ref.current, start: "top top", end: "bottom top", scrub: true } });
      gsap.to(".hero-float", { y: "+=12", repeat: -1, yoyo: true, duration: 3, ease: "sine.inOut", stagger: 0.6 });
    },
    { scope: ref },
  );
  return (
    <section ref={ref} className="grain relative overflow-hidden bg-cream">
      <div className="container-x grid min-h-[calc(100svh-7rem)] items-center gap-10 py-12 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <p className="hero-fade eyebrow mb-6 flex items-center gap-2"><Sparkles size={13} /> {home.eyebrow}</p>
          <SplitReveal as="h1" scroll={false} delay={0.1} text={home.title} className="font-display text-[clamp(3.2rem,9vw,8.5rem)] leading-[0.92] font-medium tracking-tight" />
          <p className="hero-fade mt-6 max-w-md text-base leading-relaxed text-muted">{home.body}</p>
          <div className="hero-fade mt-9 flex flex-wrap items-center gap-3">
            <Magnetic><Link href="/shop?gender=women" className="btn-dark px-8 py-4">Shop Women <ArrowRight size={16} /></Link></Magnetic>
            <Magnetic><Link href="/shop?gender=men" className="btn-light px-8 py-4">Shop Men</Link></Magnetic>
            <button onClick={() => picks[0] && ui.set({ tryOn: { productId: picks[0].id, color: picks[0].colors[0].name } })} className="ms-2 flex items-center gap-2 text-sm font-medium underline-offset-4 hover:underline">
              <span className="grid size-9 place-items-center rounded-full bg-white shadow"><ScanFace size={16} /></span> Try it on live
            </button>
          </div>
          <div className="hero-fade mt-12 flex gap-10 text-sm">
            {home.stats.map(([n, suf, label]) => (
              <div key={label}><p className="ltr-nums font-display text-3xl"><Counter to={n} suffix={suf} /></p><p className="text-muted">{label}</p></div>
            ))}
            <div><p className="font-display text-3xl">4.8★</p><p className="text-muted">Average rating</p></div>
          </div>
        </div>
        <div className="relative h-[520px] lg:col-span-6 lg:h-[680px]">
          {picks.map((p, i) => (
            <Link
              key={p.id}
              href={`/product/${p.slug}`}
              className={cn(
                "hero-card absolute overflow-hidden rounded-[28px] bg-white shadow-[0_30px_80px_-20px_rgba(0,0,0,.25)]",
                i === 0 && "top-6 left-0 z-10 h-[62%] w-[52%] -rotate-3",
                i === 1 && "top-0 right-0 h-[70%] w-[50%] rotate-2",
                i === 2 && "bottom-0 left-[26%] z-20 h-[48%] w-[44%] -rotate-1",
              )}
            >
              <div className="hero-float h-full w-full"><GarmentImage product={p} bg={["#f3ede4", "#eef0f3", "#f6ece9"][i]} /></div>
              <span className="absolute start-3 bottom-3 rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium backdrop-blur">{p.name.split("—")[0]}</span>
            </Link>
          ))}
          <div className="hero-fade absolute end-2 bottom-10 z-30 flex items-center gap-3 rounded-2xl bg-white/90 p-3 pe-5 shadow-xl backdrop-blur">
            <span className="grid size-10 place-items-center rounded-xl bg-ink text-white"><Camera size={18} /></span>
            <div className="text-xs"><p className="font-semibold">Virtual fitting room</p><p className="text-muted">Real-time body tracking</p></div>
          </div>
        </div>
      </div>
    </section>
  );
}

function CategoryMarquee() {
  const items = market().home.marquee;
  return (
    <section className="border-y border-line py-6">
      <Marquee speed={35}>
        {items.map((t) => (
          <span key={t} className="mx-8 flex items-center gap-8 font-display text-4xl whitespace-nowrap italic md:text-6xl">
            {t} <span className="text-gold not-italic">✦</span>
          </span>
        ))}
      </Marquee>
    </section>
  );
}

function ShopByCategory({ products }: { products: Product[] }) {
  const tiles: { cat: Category; gender?: Gender; title: string; span: string }[] = market().home.tiles;
  return (
    <section className="container-x py-24">
      <div className="mb-10 flex items-end justify-between">
        <div>
          <p className="eyebrow mb-3">Shop by category</p>
          <SplitReveal text={"Crafted for every\noccasion."} className="font-display text-4xl leading-tight md:text-6xl" />
        </div>
        <Link href="/shop" className="hidden items-center gap-2 text-sm font-medium md:flex">View all <ArrowUpRight size={16} /></Link>
      </div>
      <Reveal className="grid auto-rows-[260px] gap-4 md:grid-cols-4 md:auto-rows-[300px]">
        {tiles.map((t) => {
          const p = products.find((p) => p.category === t.cat && (!t.gender || p.gender === t.gender));
          if (!p) return null;
          return (
            <Link key={t.title} href={`/shop?category=${t.cat}${t.gender ? `&gender=${t.gender}` : ""}`} className={cn("group relative overflow-hidden rounded-3xl bg-cream", t.span)}>
              <GarmentImage product={p} className="transition duration-[1.2s] ease-out-expo group-hover:scale-110" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
              <div className="absolute inset-x-5 bottom-5 flex items-end justify-between text-white">
                <div>
                  <p className="font-display text-2xl md:text-3xl">{t.title}</p>
                  <p className="text-xs text-white/80">{CATEGORY_META[t.cat].blurb}</p>
                </div>
                <span className="grid size-11 place-items-center rounded-full bg-white text-ink transition duration-500 group-hover:rotate-45"><ArrowUpRight size={18} /></span>
              </div>
            </Link>
          );
        })}
      </Reveal>
    </section>
  );
}

function HorizontalRail({ title, eyebrow, products, href }: { title: string; eyebrow: string; products: Product[]; href: string }) {
  const ref = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        const dist = () => track.current!.scrollWidth - window.innerWidth + 80;
        const dir = document.documentElement.dir === "rtl" ? 1 : -1; // RTL content overflows to the left
        gsap.to(track.current, { x: () => dir * dist(), ease: "none", scrollTrigger: { trigger: ref.current, start: "top top", end: () => `+=${dist()}`, scrub: 1, pin: true, invalidateOnRefresh: true } });
      });
      return () => mm.revert();
    },
    { scope: ref },
  );
  return (
    <section ref={ref} className="overflow-hidden bg-white py-16 lg:flex lg:h-screen lg:flex-col lg:justify-center">
      <div className="container-x mb-8 flex items-end justify-between">
        <div>
          <p className="eyebrow mb-3">{eyebrow}</p>
          <h2 className="font-display text-4xl md:text-6xl">{title}</h2>
        </div>
        <Link href={href} className="btn-light">Shop all <ArrowRight size={15} /></Link>
      </div>
      <div ref={track} className="no-scrollbar flex gap-5 overflow-x-auto px-[clamp(1rem,3vw,2.5rem)] lg:overflow-visible">
        {products.map((p) => (
          <div key={p.id} className="w-[68vw] shrink-0 sm:w-[300px] lg:w-[320px]">
            <ProductCard product={p} />
          </div>
        ))}
      </div>
    </section>
  );
}

function TryOnFeature({ products }: { products: Product[] }) {
  const ui = useUI();
  const ref = useRef<HTMLElement>(null);
  const demo = products.filter((p) => canTryOn(p) && ["kameez", "tee", "dress", "kurta", "thobe", "abaya"].includes(p.silhouette)).slice(0, 6);
  const [i, setI] = useState(0);
  useGSAP(
    () => {
      gsap.from(".phone", { y: 100, rotate: 6, opacity: 0, duration: 1.4, ease: "expo.out", scrollTrigger: { trigger: ref.current, start: "top 70%" } });
      gsap.to(".scanline", { top: "100%", duration: 2.4, repeat: -1, ease: "sine.inOut", yoyo: true });
      const id = setInterval(() => setI((x) => (x + 1) % Math.max(1, demo.length)), 2200);
      return () => clearInterval(id);
    },
    { scope: ref },
  );
  const p = demo[i];
  return (
    <section ref={ref} className="relative overflow-hidden bg-ink py-28 text-white">
      <div className="pointer-events-none absolute -top-40 -right-40 size-[600px] rounded-full bg-gold/20 blur-[120px]" />
      <div className="container-x grid items-center gap-16 lg:grid-cols-2">
        <div>
          <p className="eyebrow mb-5 !text-white/60">Virtual Fitting Room</p>
          <SplitReveal text={"Try it on.\nNo trial room."} className="font-display text-5xl leading-[1.02] md:text-7xl" />
          <p className="mt-6 max-w-md text-white/70">Pick any kameez, kurta, tee, dress or jeans and a camera panel opens on the side. Our body-tracking engine fits the garment to your shoulders and hips in real time, right in your browser.</p>
          <Reveal className="mt-10 grid gap-5 sm:grid-cols-3">
            {[["01", "Choose a style", "Any colour, any size"], ["02", "Open the camera", "Or upload a full-length photo"], ["03", "See the fit", "Save the look, share, add to bag"]].map(([n, a, b]) => (
              <div key={n} className="rounded-2xl border border-white/10 p-5">
                <p className="font-display text-gold">{n}</p>
                <p className="mt-3 font-medium">{a}</p>
                <p className="text-sm text-white/60">{b}</p>
              </div>
            ))}
          </Reveal>
          {p && (
            <Magnetic className="mt-10">
              <button onClick={() => ui.set({ tryOn: { productId: p.id, color: p.colors[0].name } })} className="btn bg-white px-8 py-4 text-ink"><ScanFace size={18} /> Launch try-on</button>
            </Magnetic>
          )}
        </div>
        <div className="flex justify-center">
          <Tilt className="phone relative h-[600px] w-[300px] rounded-[48px] border-[10px] border-neutral-800 bg-gradient-to-b from-neutral-700 to-neutral-900 shadow-2xl">
            <div className="absolute top-3 left-1/2 z-20 h-6 w-24 -translate-x-1/2 rounded-full bg-black" />
            <div className="absolute inset-0 overflow-hidden rounded-[38px]">
              {/* stylised person silhouette */}
              <svg viewBox="0 0 200 400" className="absolute inset-0 h-full w-full">
                <defs><linearGradient id="skin" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#c99b7a" /><stop offset="1" stopColor="#a87656" /></linearGradient></defs>
                <rect width="200" height="400" fill="#2b2b2e" />
                <circle cx="100" cy="72" r="26" fill="url(#skin)" />
                <rect x="90" y="94" width="20" height="18" fill="url(#skin)" />
                <path d="M58 118 Q100 104 142 118 L150 250 L50 250Z" fill="#555" />
                <path d="M70 250 L95 250 L92 385 L72 385Z M105 250 L130 250 L128 385 L108 385Z" fill="#444" />
              </svg>
              {p && (
                <div key={p.id} className="absolute top-[22%] left-1/2 h-[75%] w-[100%] -translate-x-1/2 animate-[fadein_.6s_ease]">
                  <GarmentImage product={p} view="tryon" className="object-contain" />
                </div>
              )}
              <div className="scanline absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-300 to-transparent shadow-[0_0_20px_4px_rgba(110,231,183,.6)]" />
              {[[38, 29], [62, 29], [42, 62], [58, 62]].map(([x, y], k) => (
                <span key={k} className="absolute size-2.5 rounded-full border-2 border-emerald-300 bg-emerald-300/30" style={{ left: `${x}%`, top: `${y}%` }} />
              ))}
              <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-white/90 p-3 text-ink backdrop-blur">
                <p className="text-xs font-semibold">{p?.name}</p>
                <p className="text-[11px] text-muted">Fit detected · Size M recommended</p>
              </div>
            </div>
            <style>{`@keyframes fadein{from{opacity:0;transform:translate(-50%,10px)}to{opacity:1;transform:translate(-50%,0)}}`}</style>
          </Tilt>
        </div>
      </div>
    </section>
  );
}

function BannerPic({ p }: { p: Product }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={p.images![0]} alt={p.name} className="size-full object-cover" />;
}

function Banner({ products }: { products: Product[] }) {
  const b = market().home.banner;
  const ref = useRef<HTMLElement>(null);
  const pool = products.filter((p) => p.category === b.cat && p.gender === b.gender && p.images?.length);
  // three different photos (demo galleries share pictures, so de-duplicate by first image)
  const seen = new Set<string>();
  const pics = (pool.length >= 3 ? pool : products.filter((p) => p.images?.length)).filter((p) => !seen.has(p.images![0]) && seen.add(p.images![0])).slice(0, 3);
  const perks = b.cat === "abayas" ? ["Hand embroidery", "Premium crepe & nida", "Free hemming", "Delivered across the Kingdom"] : ["Hand-finished", "Premium fabrics", "Tailoring service", "Cash on Delivery"];

  useGSAP(() => {
    const q = gsap.utils.selector(ref);
    const st = { trigger: ref.current, start: "top 80%", end: "bottom top", scrub: true };
    gsap.fromTo(q(".bn-main"), { yPercent: 8, scale: 1.08 }, { yPercent: -6, scale: 1, ease: "none", scrollTrigger: st });
    gsap.fromTo(q(".bn-a"), { yPercent: 30 }, { yPercent: -25, ease: "none", scrollTrigger: st });
    gsap.fromTo(q(".bn-b"), { yPercent: 55 }, { yPercent: -35, ease: "none", scrollTrigger: st });
    const tl = gsap.timeline({ scrollTrigger: { trigger: ref.current, start: "top 65%" } });
    tl.from(q(".bn-line"), { scaleX: 0, duration: 1.1, ease: "expo.out" })
      .from(q(".bn-in"), { y: 40, opacity: 0, duration: 1, stagger: 0.12, ease: "expo.out" }, "-=0.8")
      .from(q(".bn-chip"), { y: 20, opacity: 0, scale: 0.9, duration: 0.8, ease: "back.out(1.6)" }, "-=0.5");
  }, { scope: ref });

  return (
    <section ref={ref} className="container-x py-24">
      <div className="relative overflow-hidden rounded-[2rem] bg-[#0e0d0b] text-white">
        {/* soft gold glow */}
        <div className="pointer-events-none absolute -top-40 start-1/3 size-[520px] rounded-full bg-[#c9a24a]/20 blur-[120px]" />
        <div className="relative grid min-h-[640px] items-center gap-10 p-8 md:p-14 lg:grid-cols-2">
          <div className="relative z-10 max-w-lg">
            <div className="bn-line mb-6 h-px w-24 origin-[0%_50%] bg-[#c9a24a] rtl:origin-[100%_50%]" />
            <p className="bn-in mb-5 text-xs font-medium tracking-[0.3em] text-[#d8b765] uppercase">{b.eyebrow}</p>
            <h3 className="bn-in font-display text-5xl leading-[1.05] md:text-7xl">{b.title}</h3>
            <p className="bn-in mt-6 max-w-md leading-relaxed text-white/65">{b.body}</p>
            <div className="bn-in mt-9 flex flex-wrap items-center gap-3">
              <Magnetic>
                <Link href={`/shop?category=${b.cat}&gender=${b.gender}`} className="group inline-flex items-center gap-3 rounded-full bg-[#c9a24a] px-7 py-4 text-sm font-semibold text-black transition hover:bg-[#d8b765]">
                  {b.cta}
                  <ArrowRight size={16} className="transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
                </Link>
              </Magnetic>
              <Link href="/try-on" className="inline-flex items-center gap-2 rounded-full border border-white/25 px-6 py-4 text-sm transition hover:border-white">
                <ScanFace size={16} /> Try it on live
              </Link>
            </div>
          </div>

          {/* layered collage */}
          <div className="relative h-[520px] md:h-[600px]">
            {pics[0] && (
              <Link href={`/product/${pics[0].slug}`} className="bn-main absolute inset-y-0 end-0 w-[68%] overflow-hidden rounded-[1.5rem] shadow-2xl">
                <BannerPic p={pics[0]} />
                <span className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
              </Link>
            )}
            {pics[1] && (
              <Link href={`/product/${pics[1].slug}`} className="bn-a absolute top-6 start-0 hidden w-[40%] overflow-hidden rounded-2xl border-4 border-[#0e0d0b] shadow-2xl sm:block">
                <div className="aspect-[3/4]"><BannerPic p={pics[1]} /></div>
              </Link>
            )}
            {pics[2] && (
              <Link href={`/product/${pics[2].slug}`} className="bn-b absolute bottom-4 start-[12%] hidden w-[34%] overflow-hidden rounded-2xl border-4 border-[#0e0d0b] shadow-2xl sm:block">
                <div className="aspect-[3/4]"><BannerPic p={pics[2]} /></div>
              </Link>
            )}
            {pics[0] && (
              <div className="bn-chip absolute end-4 bottom-5 rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-md">
                <p className="text-sm font-medium">{pics[0].name}</p>
                <p className="mt-0.5 text-xs text-white/70">{money(pics[0].price)}</p>
              </div>
            )}
          </div>
        </div>

        {/* gold ticker */}
        <div className="border-t border-white/10 py-4">
          <Marquee speed={40} className="text-sm text-[#d8b765]/90">
            {perks.map((t) => (
              <span key={t} className="flex items-center gap-6 px-6">
                {t}
                <Sparkles size={12} />
              </span>
            ))}
          </Marquee>
        </div>
      </div>
    </section>
  );
}

function Bestsellers({ products }: { products: Product[] }) {
  const [g, setG] = useState<Gender>("women");
  const list = products.filter((p) => p.bestseller && p.gender === g).slice(0, 8);
  return (
    <section className="container-x py-16">
      <div className="mb-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="eyebrow mb-3">Most loved</p>
          <h2 className="font-display text-4xl md:text-6xl">Bestsellers</h2>
        </div>
        <div className="flex rounded-full border border-line p-1">
          {(["women", "men"] as Gender[]).map((x) => (
            <button key={x} onClick={() => setG(x)} className={cn("rounded-full px-6 py-2 text-sm capitalize transition", g === x ? "bg-ink text-white" : "")}>{x}</button>
          ))}
        </div>
      </div>
      <div key={g} className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
        {list.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
    </section>
  );
}

function Testimonials() {
  const items = market().home.testimonials;
  return (
    <section className="py-24">
      <div className="container-x mb-10 text-center">
        <p className="eyebrow mb-3">Reviews</p>
        <h2 className="font-display text-4xl md:text-5xl">{market().home.lovedAcross}</h2>
      </div>
      <Marquee speed={60}>
        {items.map(([q, a]) => (
          <figure key={a} className="mx-3 w-[360px] shrink-0 rounded-3xl border border-line bg-white p-7">
            <Quote className="text-gold" size={22} />
            <blockquote className="mt-4 text-[15px] leading-relaxed">{q}</blockquote>
            <figcaption className="mt-5 text-xs font-semibold tracking-wide text-muted uppercase">{a}</figcaption>
          </figure>
        ))}
      </Marquee>
    </section>
  );
}
