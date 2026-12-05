import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { HELP } from "@/lib/help";
import { ContactForm } from "@/components/store/ContactForm";

export function generateStaticParams() {
  return Object.keys(HELP).map((topic) => ({ topic }));
}

export async function generateMetadata({ params }: { params: Promise<{ topic: string }> }): Promise<Metadata> {
  const { topic } = await params;
  return { title: HELP[topic]?.title ?? "Help" };
}

export default async function HelpPage({ params }: { params: Promise<{ topic: string }> }) {
  const { topic } = await params;
  const page = HELP[topic];
  if (!page) notFound();
  return (
    <div className="container-x grid gap-12 py-12 lg:grid-cols-[220px_1fr]">
      <nav className="flex flex-wrap gap-2 lg:flex-col" aria-label="Help topics">
        {Object.entries(HELP).map(([k, v]) => (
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
