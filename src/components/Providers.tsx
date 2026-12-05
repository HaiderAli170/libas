"use client";
import { Fragment, useEffect, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { loadMarket, useStore, useUI } from "@/lib/store";
import { loadPrefs } from "@/lib/market";
import { startTranslator, trTitle, watchTitle } from "@/lib/i18n/translate";
import { NAMES_AR } from "@/lib/data-sa";
import { Check } from "lucide-react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const PK_HOME_TITLE = "LIBAAS — Pakistani Fashion Online | Shalwar Kameez, Lawn, Suits & More";
const SA_HOME_TITLE = "LIBAAS — Saudi Fashion Online | Abayas, Thobes, Bishts & More";

export function Providers({ children }: { children: React.ReactNode }) {
  // bumping the key remounts the app once the chosen market's data is loaded,
  // so everything (prices, cities, copy) renders for that market
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    const prefs = loadPrefs();
    loadMarket(prefs.market).then(() => {
      if (prefs.market !== "pk") setEpoch(1);
      requestAnimationFrame(() => {
        if (prefs.lang === "ar") {
          const extra: Record<string, string> = { ...NAMES_AR };
          useStore.getState().products.forEach((p) => {
            if (p.nameAr) extra[p.name] = p.nameAr;
            if (p.descriptionAr) extra[p.description] = p.descriptionAr;
          });
          startTranslator(extra);
        }
        if (prefs.market !== "pk") {
          watchTitle((t) => {
            const en = t.replace(PK_HOME_TITLE, SA_HOME_TITLE);
            return prefs.lang === "ar" ? trTitle(en) : en;
          });
        }
        document.documentElement.classList.remove("prefs-pending");
        ScrollTrigger.refresh();
      });
    });
  }, []);
  return (
    <>
      <Fragment key={epoch}>{children}</Fragment>
      <Toaster />
    </>
  );
}

function Toaster() {
  const toast = useUI((s) => s.toast);
  const set = useUI((s) => s.set);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => set({ toast: undefined }), 2600);
    return () => clearTimeout(t);
  }, [toast, set]);
  if (!toast) return null;
  return (
    <div key={toast.id} role="status" aria-live="polite" className="fixed bottom-6 left-1/2 z-[100] -translate-x-1/2 animate-[toast_.5s_var(--ease-out-expo)]">
      <div className="flex items-center gap-3 rounded-full bg-ink px-5 py-3 text-sm text-white shadow-2xl">
        <span className="grid size-5 place-items-center rounded-full bg-white text-ink"><Check size={13} strokeWidth={3} /></span>
        {toast.text}
      </div>
      <style>{`@keyframes toast{from{opacity:0;transform:translate(-50%,20px)}to{opacity:1;transform:translate(-50%,0)}}`}</style>
    </div>
  );
}
