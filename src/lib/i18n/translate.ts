"use client";
/**
 * Runtime UI translator for the Arabic storefront.
 * Translates text nodes and a few attributes in place, and keeps watching the DOM so content
 * React renders later (drawers, toasts, filters) is translated too. Elements inside
 * [translate="no"] (admin panel, user-entered text) are left alone.
 *
 * Note: this is a pragmatic layer for the demo. For production, move strings into a typed
 * message catalogue (e.g. next-intl) so the server renders Arabic directly.
 */
import { AR, AR_RULES } from "./ar";

const ATTRS = ["placeholder", "aria-label", "title", "alt"] as const;
let dict = new Map<string, string>(Object.entries(AR));
let observer: MutationObserver | null = null;

/** Translate one string; returns null when there's no translation. */
export function tr(raw: string): string | null {
  const key = raw.trim();
  if (!key || !/[A-Za-z]/.test(key)) return null;
  const hit = dict.get(key) ?? dict.get(key.replace(/\s+/g, " "));
  if (hit !== undefined) return hit;
  // "A · B · C" → translate each part
  if (key.includes(" · ")) {
    const parts = key.split(" · ");
    const out = parts.map((p) => tr(p) ?? p);
    if (out.some((p, i) => p !== parts[i])) return out.join(" · ");
  }
  for (const [re, rep] of AR_RULES) {
    const m = key.match(re);
    if (!m) continue;
    let ok = true;
    const s = rep.replace(/\{t:(\d)\}/g, (_, n) => {
      const t = tr(m[+n]);
      if (t === null) ok = false;
      return t ?? m[+n];
    }).replace(/\$(\d)/g, (_, n) => m[+n]);
    if (ok) return s;
  }
  return null;
}

const skip = (el: Element | null) => !!el?.closest('[translate="no"], script, style, textarea, code');
// attributes (e.g. a textarea's placeholder) are fine to translate; only its typed text is off-limits
const skipAttrs = (el: Element) => !!el.closest('[translate="no"], script, style, code');

function textNode(n: Text) {
  if (skip(n.parentElement)) return;
  const v = n.nodeValue ?? "";
  const t = tr(v);
  if (t === null) return;
  const lead = v.match(/^\s*/)![0], trail = v.match(/\s*$/)![0];
  const next = lead + t + trail;
  if (next !== v) n.nodeValue = next;
}

function element(el: Element) {
  if (skipAttrs(el)) return;
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v) {
      const t = tr(v);
      if (t !== null && t !== v) el.setAttribute(a, t);
    }
  }
}

function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) return textNode(root as Text);
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const el = root as Element;
  element(el);
  if (skip(el)) return;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) textNode(n as Text);
    else element(n as Element);
  }
}

/** Arabic tab title: the whole title if known, else "<page> | لباس". */
export function trTitle(title: string): string {
  const whole = tr(title);
  if (whole) return whole;
  const m = title.match(/^(.+) [|·] LIBAAS(?: Admin)?$/);
  const page = m && tr(m[1]);
  return page ? `${page} | لباس` : title;
}

let titleObserver: MutationObserver | null = null;
/** Keep document.title passed through `fix`, including titles Next.js sets on client navigation. */
export function watchTitle(fix: (t: string) => string) {
  const apply = () => {
    const next = fix(document.title);
    if (next !== document.title) document.title = next;
  };
  apply();
  titleObserver?.disconnect();
  titleObserver = new MutationObserver(apply);
  titleObserver.observe(document.head, { subtree: true, childList: true, characterData: true });
}

/**
 * Start translating the document.
 * @param extra additional exact-match entries (e.g. product names → Arabic names)
 */
export function startTranslator(extra: Record<string, string> = {}) {
  dict = new Map([...Object.entries(AR), ...Object.entries(extra)]);
  walk(document.body);
  observer?.disconnect();
  observer = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === "characterData") textNode(m.target as Text);
      else if (m.type === "attributes") element(m.target as Element);
      else m.addedNodes.forEach(walk);
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
}
