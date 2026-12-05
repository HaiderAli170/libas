"use client";
import { useEffect } from "react";

/** Opens the store in the Saudi market; `/ksa?lang=en` opens it in English. */
export function EnterMarket() {
  useEffect(() => {
    const lang = new URLSearchParams(location.search).get("lang") === "en" ? "en" : "ar";
    location.replace(`/?market=sa&lang=${lang}`);
  }, []);
  return <div className="grid min-h-screen place-items-center font-display text-3xl">لباس</div>;
}
