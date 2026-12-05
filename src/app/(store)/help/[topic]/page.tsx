import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { HELP } from "@/lib/help";
import { HelpView } from "@/components/store/HelpView";

export function generateStaticParams() {
  return Object.keys(HELP).map((topic) => ({ topic }));
}

export async function generateMetadata({ params }: { params: Promise<{ topic: string }> }): Promise<Metadata> {
  const { topic } = await params;
  return { title: HELP[topic]?.title ?? "Help" };
}

export default async function HelpPage({ params }: { params: Promise<{ topic: string }> }) {
  const { topic } = await params;
  if (!HELP[topic]) notFound();
  return <HelpView topic={topic} />;
}
