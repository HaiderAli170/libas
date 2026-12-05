/**
 * Brands that embed the LIBAAS try-on widget on their own sites (server only).
 *
 * Configure with TRYON_BRANDS (JSON), e.g.
 *   {"shop_abc123": {"name": "Noor Abayas", "imageHosts": ["cdn.shopify.com"], "daily": 300}}
 * A key is public (it sits in the brand's page source), so what protects you is the daily
 * quota per key and the list of hosts its product photos may come from.
 * The built-in "demo" key powers /widget-demo.html.
 */
export interface Brand {
  name: string;
  /** Hosts product photos may be fetched from; "*" = any public https host. */
  imageHosts: string[];
  /** AI try-ons per day for this brand. */
  daily: number;
}

const BUILT_IN: Record<string, Brand> = {
  demo: { name: "Demo store", imageHosts: ["images.unsplash.com"], daily: 40 },
};

function load(): Record<string, Brand> {
  try {
    const extra = JSON.parse(process.env.TRYON_BRANDS || "{}") as Record<string, Partial<Brand>>;
    const out: Record<string, Brand> = { ...BUILT_IN };
    for (const [k, b] of Object.entries(extra)) out[k] = { name: b.name ?? k, imageHosts: b.imageHosts ?? [], daily: b.daily ?? 100 };
    return out;
  } catch {
    console.error("[brands] TRYON_BRANDS is not valid JSON");
    return BUILT_IN;
  }
}

export function getBrand(key: string | undefined | null): Brand | null {
  if (!key) return null;
  return load()[key] ?? null;
}

const used = new Map<string, { day: string; n: number }>();
/** Count one try-on against a brand's daily quota; false when the quota is used up. */
export function takeQuota(key: string, b: Brand) {
  const day = new Date().toISOString().slice(0, 10);
  const u = used.get(key);
  const n = u?.day === day ? u.n : 0;
  if (n >= b.daily) return false;
  used.set(key, { day, n: n + 1 });
  return true;
}

/** Is this hostname allowed for the brand? Blocks local/private addresses for "*". */
export function hostAllowed(b: Brand, host: string) {
  if (b.imageHosts.includes(host)) return true;
  if (!b.imageHosts.includes("*")) return false;
  const h = host.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(":")) return false; // no raw IPs
  return h.includes(".");
}
