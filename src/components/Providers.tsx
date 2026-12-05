"use client";
import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useStore, useUI } from "@/lib/store";
import { Check } from "lucide-react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    useStore.persist.rehydrate();
  }, []);
  return (
    <>
      {children}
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
