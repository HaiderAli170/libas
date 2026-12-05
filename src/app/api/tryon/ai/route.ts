import { getBrand, hostAllowed, takeQuota, type Brand } from "@/lib/brands";

/**
 * AI photo try-on: the shopper's photo + the product photo → Gemini image model → the shopper
 * wearing the garment. The API key stays on the server.
 *
 * Env: GEMINI_API_KEY (required), GEMINI_IMAGE_MODEL (default gemini-2.5-flash-image).
 * Without a key the endpoint answers 501 and the page explains how to enable it.
 */
export const maxDuration = 60;

const MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const GARMENT_HOSTS = ["images.unsplash.com"];

// Simple per-IP limit so a public demo can't run up the Gemini bill (per server instance).
const LIMIT = Number(process.env.AI_TRYON_HOURLY_LIMIT || 10);
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now(), recent = (hits.get(ip) ?? []).filter((t) => now - t < 3600_000);
  if (recent.length >= LIMIT) return true;
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

interface Body {
  key?: string; // brand key when called from the embeddable widget
  person: string; // data URL (jpeg/png/webp)
  garmentUrl: string; // product photo
  name: string;
  kind: string; // e.g. "thobe", "abaya"
  color?: string;
  size?: string;
  fit?: string; // e.g. "perfect", "long", "short"
}

function parseDataUrl(s: string) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(s ?? "");
  if (!m) return null;
  if ((m[2].length * 3) / 4 > MAX_IMAGE_BYTES) return null;
  return { mime: m[1], data: m[2] };
}

async function fetchGarment(url: string, origin: string, brand: Brand | null) {
  let u: URL;
  try {
    u = new URL(url, origin);
  } catch {
    return null;
  }
  const sameOrigin = u.origin === origin;
  if (u.protocol !== "https:" && !sameOrigin) return null;
  if (!sameOrigin && !GARMENT_HOSTS.includes(u.hostname) && !(brand && hostAllowed(brand, u.hostname))) return null;
  const r = await fetch(u, { signal: AbortSignal.timeout(15000), redirect: "error" });
  if (!r.ok) return null;
  const mime = (r.headers.get("content-type") ?? "image/jpeg").split(";")[0];
  if (!/^image\/(jpeg|png|webp)$/.test(mime)) return null;
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.byteLength > MAX_IMAGE_BYTES) return null;
  return { mime, data: buf.toString("base64") };
}

function prompt(b: Body) {
  const fit = b.fit && b.fit !== "perfect" ? ` The shopper chose size ${b.size}, which is ${b.fit === "long" ? "a little long" : b.fit === "short" ? "a little short" : b.fit === "loose" ? "a little loose" : "a little tight"} for them; show that honestly.` : b.size ? ` Size ${b.size}, a good fit.` : "";
  return [
    "You are a virtual fitting room for a fashion store.",
    "Image 1 is a photo of the shopper. Image 2 is the product photo.",
    `Edit image 1 so the shopper is wearing the ${b.kind} from image 2 (${b.name}${b.color ? `, colour ${b.color}` : ""}).`,
    "Copy the garment exactly from image 2: same colour, fabric, embroidery, trims, buttons, collar, sleeve shape and length. Do not invent details.",
    "The garment replaces the shopper's current outer clothing and drapes naturally on their body, pose and proportions, with realistic folds, shadows and lighting matching image 1.",
    "Keep everything else unchanged: the shopper's face, identity, hair, skin tone, body shape, hands, pose, background and camera framing. Keep it modest and respectful.",
    fit,
    "Return one photorealistic image only.",
  ].join(" ");
}

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return Response.json({ error: "not_configured" }, { status: 501 });
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (limited(ip)) return Response.json({ error: "rate_limited" }, { status: 429 });

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const brand = getBrand(body.key);
  if (body.key && !brand) return Response.json({ error: "bad_key" }, { status: 403 });
  if (brand && !takeQuota(body.key!, brand)) return Response.json({ error: "quota" }, { status: 429 });
  const person = parseDataUrl(body.person);
  if (!person || !body.garmentUrl || !body.name) return Response.json({ error: "bad_request" }, { status: 400 });
  const garment = await fetchGarment(body.garmentUrl, new URL(req.url).origin, brand).catch(() => null);
  if (!garment) return Response.json({ error: "garment_unavailable" }, { status: 400 });

  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt(body) }, { inline_data: { mime_type: person.mime, data: person.data } }, { inline_data: { mime_type: garment.mime, data: garment.data } }] }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
    }),
    signal: AbortSignal.timeout(55000),
  }).catch(() => null);
  if (!r) return Response.json({ error: "timeout" }, { status: 504 });
  const j = (await r.json().catch(() => null)) as { candidates?: { content?: { parts?: { inlineData?: { mimeType: string; data: string }; inline_data?: { mime_type: string; data: string } }[] } }[]; error?: { message?: string } } | null;
  if (!r.ok) {
    console.error("[ai-tryon] Gemini error", r.status, j?.error?.message);
    return Response.json({ error: "ai_failed" }, { status: 502 });
  }
  for (const part of j?.candidates?.[0]?.content?.parts ?? []) {
    const img = part.inlineData ?? (part.inline_data && { mimeType: part.inline_data.mime_type, data: part.inline_data.data });
    if (img?.data) return Response.json({ image: `data:${img.mimeType};base64,${img.data}` });
  }
  return Response.json({ error: "no_image" }, { status: 502 });
}
