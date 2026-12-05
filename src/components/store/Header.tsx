"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Heart, Menu, Search, ShoppingBag, User, X, ScanFace, ChevronRight } from "lucide-react";
import { useStore, useUI } from "@/lib/store";
import { CATEGORY_META } from "@/lib/data";
import { GarmentImage } from "@/components/ui/GarmentImage";
import { Marquee } from "@/components/ui/Motion";
import { cn } from "@/lib/utils";
import { getPrefs, market, MARKETS, switchPrefs, type Market } from "@/lib/market";

export function Header() {
  const ui = useUI();
  const count = useStore((s) => s.cart.reduce((a, c) => a + c.qty, 0));
  const wish = useStore((s) => s.wishlist.length);
  const user = useStore((s) => s.user);
  const announcement = useStore((s) => s.settings.announcement);
  const products = useStore((s) => s.products);
  const MENU = market().menu;
  const [mega, setMega] = useState<number | null>(null);
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const path = usePathname();
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    let last = 0;
    const on = () => {
      const y = window.scrollY;
      setHidden(y > 200 && y > last);
      setScrolled(y > 10);
      last = y;
    };
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const [prevPath, setPrevPath] = useState(path);
  if (prevPath !== path) {
    setPrevPath(path);
    setMega(null);
  }
  useEffect(() => {
    useUI.getState().set({ menuOpen: false });
  }, [path]);


  const active = mega !== null ? MENU[mega] : null;
  const featured = active?.gender ? products.filter((p) => p.gender === active.gender && p.active && (p.isNew || p.bestseller)).slice(0, 2) : [];

  return (
    <>
      <div className="bg-ink py-2 text-[11px] tracking-wide text-white">
        <Marquee speed={40}>
          {[announcement, "Virtual Try-On is live — see it on you before you buy", "Easy 7-day exchanges", announcement].map((t, i) => (
            <span key={i} className="mx-10 whitespace-nowrap">{t}</span>
          ))}
        </Marquee>
      </div>
      <header ref={ref} onMouseLeave={() => setMega(null)} className={cn("sticky top-0 z-50 border-b bg-white/90 backdrop-blur-xl transition-all duration-500", hidden && mega === null ? "-translate-y-full" : "translate-y-0", scrolled ? "border-line" : "border-transparent")}>
        <div className="container-x flex h-16 items-center justify-between gap-4 md:h-20">
          <div className="flex items-center gap-8">
            <button className="nav-item lg:hidden" aria-label="Open menu" onClick={() => ui.set({ menuOpen: true })}>
              <Menu size={22} />
            </button>
            <Link href="/" className="nav-item font-display text-2xl font-semibold tracking-[0.18em] md:text-[28px]">LIBAAS</Link>
            <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
              {MENU.map((m, i) => (
                <Link key={m.label} href={m.href} onMouseEnter={() => setMega(m.cats ? i : null)} className={cn("nav-item relative rounded-full px-2.5 py-2 text-[13px] font-medium tracking-wide whitespace-nowrap transition hover:bg-cream xl:px-3.5", m.label === "Sale" && "text-sale")}>
                  {m.label}
                </Link>
              ))}
              <Link href="/try-on" className="nav-item ms-1 inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-2 text-[13px] font-medium whitespace-nowrap hover:border-ink">
                <ScanFace size={14} /> Try-On
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-1">
            <MarketSwitch className="max-lg:hidden" />
            <button onClick={() => ui.set({ searchOpen: true })} className="nav-item flex items-center gap-2 rounded-full px-3 py-2 text-sm whitespace-nowrap text-muted transition hover:bg-cream xl:border xl:border-line xl:pe-10" aria-label="Search">
              <Search size={18} className="text-ink" /> <span className="hidden xl:inline">{market().searchHint}</span>
            </button>
            <Link href={user ? "/account" : "/account/login"} className="nav-item grid size-10 place-items-center rounded-full hover:bg-cream" aria-label="Account">
              <User size={19} />
            </Link>
            <Link href="/wishlist" className="nav-item relative grid size-10 place-items-center rounded-full hover:bg-cream max-sm:hidden" aria-label="Wishlist">
              <Heart size={19} />
              {wish > 0 && <span className="absolute top-1 end-1 grid size-4 place-items-center rounded-full bg-ink text-[9px] text-white">{wish}</span>}
            </Link>
            <button onClick={() => ui.set({ cartOpen: true })} className="nav-item relative grid size-10 place-items-center rounded-full hover:bg-cream" aria-label={`Cart, ${count} items`}>
              <ShoppingBag size={19} />
              {count > 0 && <span className="absolute top-1 end-0.5 grid size-4 place-items-center rounded-full bg-ink text-[9px] text-white">{count}</span>}
            </button>
          </div>
        </div>
        {/* Mega menu */}
        <div className={cn("absolute inset-x-0 top-full overflow-hidden border-b border-line bg-white transition-all duration-500 ease-out-expo", active ? "visible max-h-[420px] opacity-100" : "invisible max-h-0 opacity-0")}>
          {active && (
            <div className="container-x grid grid-cols-12 gap-8 py-10">
              <div className="col-span-3">
                <p className="eyebrow mb-4">{active.label}</p>
                <ul className="space-y-2.5">
                  {active.cats!.map((c) => (
                    <li key={c}>
                      <Link href={`/shop?gender=${active.gender}&category=${c}`} className="group flex items-center justify-between text-[15px] hover:text-gold">
                        {CATEGORY_META[c].label} <ChevronRight size={14} className="opacity-0 transition group-hover:translate-x-1 group-hover:opacity-100" />
                      </Link>
                    </li>
                  ))}
                  <li><Link href={active.href} className="text-[15px] font-semibold underline underline-offset-4">Shop all {active.label}</Link></li>
                </ul>
              </div>
              <div className="col-span-3">
                <p className="eyebrow mb-4">Collections</p>
                <ul className="space-y-2.5 text-[15px]">
                  <li><Link href={`/shop?gender=${active.gender}&collection=new`}>New Arrivals</Link></li>
                  <li><Link href={`/shop?gender=${active.gender}&collection=bestsellers`}>Bestsellers</Link></li>
                  <li><Link href={`/shop?gender=${active.gender}&collection=sale`} className="text-sale">Sale</Link></li>
                  <li><Link href="/try-on">Virtual Try-On Studio</Link></li>
                </ul>
              </div>
              <div className="col-span-6 grid grid-cols-2 gap-4">
                {featured.map((p) => (
                  <Link key={p.id} href={`/product/${p.slug}`} className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-cream">
                    <GarmentImage product={p} className="transition duration-700 group-hover:scale-105" />
                    <span className="absolute start-3 bottom-3 rounded-full bg-white px-3 py-1 text-xs font-medium">{p.name}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </header>
      <MobileMenu />
    </>
  );
}

/** Market (country) and language picker. Switching reloads into the other storefront. */
export function MarketSwitch({ className }: { className?: string }) {
  const { market: m, lang } = getPrefs();
  return (
    <div className={cn("flex items-center gap-1 text-xs", className)} translate="no">
      <select
        aria-label="Market"
        value={m}
        onChange={(e) => switchPrefs({ market: e.target.value as Market })}
        className="cursor-pointer rounded-full border border-line bg-white px-2.5 py-2 outline-none hover:border-ink"
      >
        {Object.values(MARKETS).map((x) => (
          <option key={x.code} value={x.code}>{x.flag} {x.code === "sa" ? "السعودية" : x.name}</option>
        ))}
      </select>
      {MARKETS[m].langs.length > 1 && (
        <button onClick={() => switchPrefs({ lang: lang === "ar" ? "en" : "ar" })} className="rounded-full border border-line px-3 py-2 font-medium hover:border-ink" aria-label="Language">
          {lang === "ar" ? "EN" : "عربي"}
        </button>
      )}
    </div>
  );
}

function MobileMenu() {
  const ui = useUI();
  const MENU = market().menu;
  return (
    <div className={cn("fixed inset-0 z-[60] overflow-hidden lg:hidden", ui.menuOpen ? "visible" : "invisible")}>
      <div className={cn("absolute inset-0 bg-black/40 transition", ui.menuOpen ? "opacity-100" : "opacity-0")} onClick={() => ui.set({ menuOpen: false })} />
      <nav className={cn("absolute inset-y-0 start-0 w-[85%] max-w-sm overflow-y-auto bg-white p-6 transition-transform duration-500 ease-out-expo", ui.menuOpen ? "translate-x-0" : "-translate-x-full rtl:translate-x-full")}>
        <div className="mb-8 flex items-center justify-between">
          <span className="font-display text-2xl tracking-[0.18em]">LIBAAS</span>
          <button aria-label="Close menu" onClick={() => ui.set({ menuOpen: false })}><X /></button>
        </div>
        {MENU.map((m) => (
          <div key={m.label} className="border-b border-line py-3">
            <Link href={m.href} className="font-display text-2xl">{m.label}</Link>
            {m.cats && (
              <div className="mt-2 flex flex-wrap gap-2">
                {m.cats.map((c) => (
                  <Link key={c} href={`/shop?gender=${m.gender}&category=${c}`} className="chip">{CATEGORY_META[c].label}</Link>
                ))}
              </div>
            )}
          </div>
        ))}
        <div className="mt-6 grid gap-3 text-sm">
          <MarketSwitch />
          <Link href="/try-on" className="btn-dark"><ScanFace size={16} /> Virtual Try-On</Link>
          <Link href="/track">Track order</Link>
          <Link href="/wishlist">Wishlist</Link>
          <Link href="/help/contact">Help & contact</Link>
        </div>
      </nav>
    </div>
  );
}
