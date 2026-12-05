import Stripe from "stripe";

/** Stripe webhook: verifies the signature and marks the order paid. Wire `markPaid` to your database. */
export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY, secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!key || !secret) return new Response("Stripe not configured", { status: 501 });
  const stripe = new Stripe(key);
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return new Response("Bad signature", { status: 400 });
  }
  if (event.type === "checkout.session.completed") {
    const orderId = (event.data.object as Stripe.Checkout.Session).metadata?.orderId;
    console.log("[stripe] order paid", orderId); // TODO: update order in your DB
  }
  return Response.json({ received: true });
}
