import Stripe from "stripe";

/**
 * Creates a Stripe Checkout Session for an order.
 * Set STRIPE_SECRET_KEY (and optionally NEXT_PUBLIC_SITE_URL) to enable live card payments.
 * Without a key the endpoint answers { demo: true } and the storefront uses its built-in demo card form.
 */
export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return Response.json({ demo: true });
  const body = (await req.json()) as { orderId: string; currency?: string; email: string; lines: { name: string; price: number; qty: number }[]; shipping: number; discount: number };
  if (!body?.orderId || !Array.isArray(body.lines) || !body.lines.length) return Response.json({ error: "Invalid order" }, { status: 400 });
  const currency = body.currency === "sar" ? "sar" : "pkr";
  const stripe = new Stripe(key);
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const coupon = body.discount > 0 ? await stripe.coupons.create({ amount_off: Math.round(body.discount * 100), currency, duration: "once" }) : undefined;
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: body.email,
    line_items: [
      ...body.lines.map((l) => ({ quantity: l.qty, price_data: { currency, unit_amount: Math.round(l.price * 100), product_data: { name: l.name } } })),
      ...(body.shipping > 0 ? [{ quantity: 1, price_data: { currency, unit_amount: Math.round(body.shipping * 100), product_data: { name: "Delivery" } } }] : []),
    ],
    discounts: coupon ? [{ coupon: coupon.id }] : undefined,
    metadata: { orderId: body.orderId },
    success_url: `${origin}/order/${body.orderId}?paid=card`,
    cancel_url: `${origin}/checkout?cancelled=1`,
  });
  return Response.json({ url: session.url });
}
