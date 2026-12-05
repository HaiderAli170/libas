import { createDecartClient } from "@decartai/sdk";

/**
 * Live AI try-on: mints a short-lived Decart client token so the browser can stream the camera
 * to Decart's real-time try-on model (lucy-vton) without ever seeing the real API key.
 *
 * Env: DECART_API_KEY (required), LIVE_TRYON_SECONDS (max session length, default 20),
 * LIVE_TRYON_HOURLY_LIMIT (sessions per visitor per hour, default 5).
 * Billing is per second of streaming (~$0.02/s), so the session cap is the cost cap.
 */
const MODEL = "lucy-vton-latest";
const SECONDS = Math.max(10, Number(process.env.LIVE_TRYON_SECONDS || 20));
const LIMIT = Number(process.env.LIVE_TRYON_HOURLY_LIMIT || 5);
const hits = new Map<string, number[]>();

export async function POST(req: Request) {
  const apiKey = process.env.DECART_API_KEY;
  if (!apiKey) return Response.json({ error: "not_configured" }, { status: 501 });
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const now = Date.now(), recent = (hits.get(ip) ?? []).filter((t) => now - t < 3600_000);
  if (recent.length >= LIMIT) return Response.json({ error: "rate_limited" }, { status: 429 });
  recent.push(now);
  hits.set(ip, recent);

  const origin = req.headers.get("origin");
  try {
    const token = await createDecartClient({ apiKey }).tokens.create({
      expiresIn: 60,
      allowedModels: [MODEL],
      ...(origin ? { allowedOrigins: [origin] } : {}),
      constraints: { realtime: { maxSessionDuration: SECONDS } },
    });
    return Response.json({ apiKey: token.apiKey, seconds: SECONDS });
  } catch (e) {
    console.error("[live-tryon] token error", e instanceof Error ? e.message : e);
    return Response.json({ error: "ai_failed" }, { status: 502 });
  }
}
