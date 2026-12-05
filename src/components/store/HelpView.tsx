"use client";
import Link from "next/link";
import { HELP } from "@/lib/help";
import { HELP_SA_AR, HELP_SA_EN } from "@/lib/help-sa";
import { getPrefs } from "@/lib/market";
import { ContactForm } from "./ContactForm";

/** Help pages; content depends on the shopper's market and language. */
export function HelpView({ topic }: { topic: string }) {
  const { market, lang } = getPrefs();
  const help = market === "sa" ? (lang === "ar" ? HELP_SA_AR : HELP_SA_EN) : HELP;
  const page = help[topic] ?? HELP[topic];
  return (
    <div className="container-x grid gap-12 py-12 lg:grid-cols-[220px_1fr]">
      <nav className="flex flex-wrap gap-2 lg:flex-col" aria-label="Help topics">
        {Object.entries(help).map(([k, v]) => (
          <Link key={k} href={`/help/${k}`} className={`rounded-xl px-4 py-2.5 text-sm ${k === topic ? "bg-ink text-white" : "hover:bg-cream"}`}>{v.title}</Link>
        ))}
      </nav>
      <article className="max-w-3xl">
        <h1 className="font-display text-4xl md:text-5xl">{page.title}</h1>
        <div className="mt-8 space-y-8">
          {page.sections.map(([h, b]) => (
            <section key={h}>
              <h2 className="text-lg font-semibold">{h}</h2>
              <p className="mt-2 leading-relaxed whitespace-pre-line text-muted">{b}</p>
            </section>
          ))}
        </div>
        {topic === "contact" && <ContactForm />}
      </article>
    </div>
  );
}
