"use client";
import { useState } from "react";
import { useUI } from "@/lib/store";
export function ContactForm() {
  const notify = useUI((u) => u.notify);
  const [sent, setSent] = useState(false);
  return sent ? (
    <p className="mt-10 rounded-2xl bg-cream p-6 text-sm">Thanks! We’ll get back to you within one working day.</p>
  ) : (
    <form className="mt-10 grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); setSent(true); notify("Message sent"); }}>
      <input required className="input" placeholder="Name" />
      <input required type="email" className="input" placeholder="Email" />
      <input className="input sm:col-span-2" placeholder="Order number (optional)" />
      <textarea required className="input min-h-32 sm:col-span-2" placeholder="How can we help?" />
      <button className="btn-dark sm:col-span-2 sm:justify-self-start">Send message</button>
    </form>
  );
}
