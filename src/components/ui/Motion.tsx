"use client";
/**
 * Animated building blocks in the spirit of motionsites.ai sections:
 * split-text reveals, scroll reveals, magnetic buttons, marquees, counters, tilt cards.
 * All powered by GSAP + ScrollTrigger and respectful of prefers-reduced-motion.
 */
import { useRef, type ReactNode, type ElementType } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { cn } from "@/lib/utils";

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function SplitReveal({ text, as: Tag = "h2", className, delay = 0, scroll = true }: { text: string; as?: ElementType; className?: string; delay?: number; scroll?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      if (reduced()) return;
      gsap.from(ref.current!.querySelectorAll(".split-line > span"), {
        yPercent: 110,
        rotate: 3,
        duration: 1.1,
        ease: "expo.out",
        stagger: 0.08,
        delay,
        scrollTrigger: scroll ? { trigger: ref.current, start: "top 88%" } : undefined,
      });
    },
    { scope: ref },
  );
  return (
    <Tag ref={ref} className={className} aria-label={text}>
      {text.split("\n").map((line, i) => (
        <span key={i} className="split-line" aria-hidden>
          <span>{line}</span>
        </span>
      ))}
    </Tag>
  );
}

export function Reveal({ children, className, y = 40, stagger = 0.08, as: Tag = "div" }: { children: ReactNode; className?: string; y?: number; stagger?: number; as?: ElementType }) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      if (reduced()) return;
      const items = ref.current!.querySelectorAll(":scope > *");
      gsap.from(items, { y, opacity: 0, duration: 1, ease: "power3.out", stagger, scrollTrigger: { trigger: ref.current, start: "top 85%" } });
    },
    { scope: ref },
  );
  return (
    <Tag ref={ref} className={className}>
      {children}
    </Tag>
  );
}

export function Magnetic({ children, className, strength = 0.35 }: { children: ReactNode; className?: string; strength?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const el = ref.current!;
      if (reduced() || window.matchMedia("(pointer: coarse)").matches) return;
      const xTo = gsap.quickTo(el, "x", { duration: 0.6, ease: "elastic.out(1,0.4)" });
      const yTo = gsap.quickTo(el, "y", { duration: 0.6, ease: "elastic.out(1,0.4)" });
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * strength);
        yTo((e.clientY - r.top - r.height / 2) * strength);
      };
      const leave = () => {
        xTo(0);
        yTo(0);
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerleave", leave);
      return () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerleave", leave);
      };
    },
    { scope: ref },
  );
  return (
    <div ref={ref} className={cn("inline-block", className)}>
      {children}
    </div>
  );
}

export function Marquee({ children, speed = 30, className, reverse }: { children: ReactNode; speed?: number; className?: string; reverse?: boolean }) {
  return (
    <div className={cn("relative flex overflow-hidden", className)}>
      <div className="animate-marquee flex shrink-0 items-center" style={{ ["--marquee-speed" as string]: `${speed}s`, animationDirection: reverse ? "reverse" : "normal" }}>
        <div className="flex shrink-0 items-center">{children}</div>
        <div className="flex shrink-0 items-center" aria-hidden>
          {children}
        </div>
      </div>
    </div>
  );
}

export function Counter({ to, suffix = "", className }: { to: number; suffix?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      const o = { v: 0 };
      gsap.to(o, {
        v: to,
        duration: reduced() ? 0 : 2,
        ease: "power2.out",
        scrollTrigger: { trigger: ref.current, start: "top 90%" },
        onUpdate: () => {
          if (ref.current) ref.current.textContent = Math.round(o.v).toLocaleString() + suffix;
        },
      });
    },
    { scope: ref },
  );
  return (
    <span ref={ref} className={className}>
      0{suffix}
    </span>
  );
}

export function Tilt({ children, className, max = 8 }: { children: ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const el = ref.current!;
      if (reduced() || window.matchMedia("(pointer: coarse)").matches) return;
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        gsap.to(el, { rotateY: px * max, rotateX: -py * max, transformPerspective: 900, duration: 0.5, ease: "power2.out" });
      };
      const leave = () => gsap.to(el, { rotateX: 0, rotateY: 0, duration: 0.8, ease: "power3.out" });
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerleave", leave);
      return () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerleave", leave);
      };
    },
    { scope: ref },
  );
  return (
    <div ref={ref} className={className} style={{ transformStyle: "preserve-3d" }}>
      {children}
    </div>
  );
}

/** Clip-path image reveal on scroll. */
export function MaskReveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (reduced()) return;
      gsap.fromTo(ref.current, { clipPath: "inset(12% 12% 12% 12% round 32px)" }, { clipPath: "inset(0% 0% 0% 0% round 24px)", ease: "none", scrollTrigger: { trigger: ref.current, start: "top 90%", end: "top 30%", scrub: true } });
      const inner = ref.current!.firstElementChild;
      if (inner) gsap.fromTo(inner, { scale: 1.25 }, { scale: 1, ease: "none", scrollTrigger: { trigger: ref.current, start: "top bottom", end: "bottom top", scrub: true } });
    },
    { scope: ref },
  );
  return (
    <div ref={ref} className={cn("overflow-hidden", className)}>
      {children}
    </div>
  );
}
