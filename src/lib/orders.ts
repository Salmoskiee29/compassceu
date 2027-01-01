// Creating and completing orders. Access is only ever given by fulfill_order() in the database.
import "server-only";
import type Stripe from "stripe";
import { sendReceipt } from "./email";
import { stripe } from "./payments";
import type { CartQuote } from "./pricing";
import { siteOrigin } from "./site-url";
import { createAdminClient } from "./supabase/admin";

type Provider = "stripe" | "test" | "free";

async function createOrder(userId: string, quote: CartQuote, provider: Provider) {
  const amount = Math.round(quote.total * 100);
  const items = quote.lines.filter((l) => !l.covered).map((l) => ({ title: l.title, cents: Math.round(l.price * 100) }));
  if (quote.deal) items.push({ title: "Design a Deal discount", cents: -Math.round(quote.deal.savings * 100) });
  if (quote.allocation.reduce((s, c) => s + c.cents, 0) !== amount) throw new Error("The order total doesn't add up. No card was charged.");
  const { data, error } = await createAdminClient()
    .from("orders")
    .insert({ user_id: userId, items, courses: quote.allocation, amount_cents: amount, provider })
    .select("id")
    .single();
  if (error) throw new Error(`Couldn't create the order: ${error.message}`);
  return { id: data.id as string, amount };
}

/** Gives access and emails a receipt. Safe to call more than once for the same order. */
export async function fulfillOrder(orderId: string, payment: string | null) {
  const db = createAdminClient();
  const { data: first, error } = await db.rpc("fulfill_order", { p_order: orderId, p_payment: payment });
  if (error) throw new Error(`Couldn't complete the order: ${error.message}`);
  if (!first) return;

  const { data: order } = await db.from("orders").select("id, user_id, items, amount_cents, provider").eq("id", orderId).single();
  if (!order) return;
  const { data } = await db.auth.admin.getUserById(order.user_id);
  if (data.user?.email) await sendReceipt(data.user.email, order, await siteOrigin());
}

/** Free and test orders complete immediately. */
export async function completeInstantOrder(userId: string, quote: CartQuote, provider: "test" | "free") {
  const order = await createOrder(userId, quote, provider);
  await fulfillOrder(order.id, provider === "test" ? `TEST-${order.id.slice(0, 8).toUpperCase()}` : null);
}

/** Creates a Stripe Checkout page and returns its URL. */
export async function startStripeCheckout(user: { id: string; email?: string }, quote: CartQuote) {
  const order = await createOrder(user.id, quote, "stripe");
  const origin = await siteOrigin();
  const n = quote.courses.length;
  const session = await stripe().checkout.sessions.create(
    {
      mode: "payment",
      client_reference_id: order.id,
      metadata: { order_id: order.id },
      payment_intent_data: { metadata: { order_id: order.id } },
      customer_email: user.email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: order.amount,
            product_data: {
              name: n === 1 ? quote.courses[0].title : `CompassCEU order (${n} courses)`,
              ...(n > 1 ? { description: quote.lines.filter((l) => !l.covered).map((l) => l.title).join(", ").slice(0, 500) } : {}),
            },
          },
        },
      ],
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/cart`,
    },
    { idempotencyKey: `checkout-${order.id}` },
  );
  const { error } = await createAdminClient().from("orders").update({ provider_session: session.id }).eq("id", order.id);
  if (error || !session.url) throw new Error("Couldn't start the payment. No card was charged.");
  return session.url;
}

/** Completes the order behind a Stripe session if (and only if) Stripe says it's paid in full. */
export async function fulfillStripeSession(session: Stripe.Checkout.Session, expectedUserId?: string) {
  if (session.payment_status !== "paid") return false;
  const orderId = session.metadata?.order_id;
  if (!orderId) return false; // not one of ours
  const { data: order, error } = await createAdminClient()
    .from("orders")
    .select("id, user_id, amount_cents, currency")
    .eq("id", orderId)
    .maybeSingle();
  if (error) throw new Error(`Couldn't load the order: ${error.message}`);
  if (!order || (expectedUserId && order.user_id !== expectedUserId)) return false;
  if (session.amount_total !== order.amount_cents || session.currency?.toUpperCase() !== order.currency) {
    throw new Error(`Stripe amount does not match order ${orderId}.`);
  }
  const pi = session.payment_intent;
  await fulfillOrder(order.id, typeof pi === "string" ? pi : (pi?.id ?? session.id));
  return true;
}
