import { easypaisaPayload } from "@/lib/wallets";

export async function POST(req: Request) {
  if (!process.env.EASYPAISA_STORE_ID) return Response.json({ demo: true });
  const b = (await req.json()) as { orderId: string; amount: number; phone: string; email: string };
  if (!b?.orderId || !(b.amount > 0)) return Response.json({ error: "Invalid order" }, { status: 400 });
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  return Response.json(easypaisaPayload({ ...b, returnUrl: `${origin}/order/${b.orderId}?paid=easypaisa` }));
}
