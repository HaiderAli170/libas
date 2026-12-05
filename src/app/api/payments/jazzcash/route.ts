import { jazzcashPayload } from "@/lib/wallets";

export async function POST(req: Request) {
  if (!process.env.JAZZCASH_MERCHANT_ID) return Response.json({ demo: true });
  const b = (await req.json()) as { orderId: string; amount: number; phone: string };
  if (!b?.orderId || !(b.amount > 0)) return Response.json({ error: "Invalid order" }, { status: 400 });
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  return Response.json(jazzcashPayload({ ...b, returnUrl: `${origin}/order/${b.orderId}?paid=jazzcash` }));
}
