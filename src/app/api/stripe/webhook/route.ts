import type Stripe from "stripe";
import { fulfillStripeSession } from "@/lib/orders";
import { paymentMode, stripe } from "@/lib/payments";
import { createAdminClient } from "@/lib/supabase/admin";

// Stripe → Developers → Webhooks → endpoint https://YOUR-DOMAIN/api/stripe/webhook
// Events: checkout.session.completed, checkout.session.async_payment_succeeded,
//         checkout.session.expired, charge.refunded, charge.dispute.created
export async function POST(request: Request) {
  if (paymentMode() !== "stripe") return new Response("Not configured", { status: 404 });

  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(
      await request.text(),
      request.headers.get("stripe-signature") ?? "",
      process.env.STRIPE_WEBHOOK_SECRET!,
    );
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  const db = createAdminClient();
  const paymentId = (pi: string | { id: string } | null) => (typeof pi === "string" ? pi : pi?.id);

  // Any error thrown below returns a 500, and Stripe sends the event again later.
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await fulfillStripeSession(event.data.object);
      break;

    case "checkout.session.expired": {
      const { error } = await db
        .from("orders")
        .update({ status: "expired" })
        .eq("provider_session", event.data.object.id)
        .eq("status", "pending");
      if (error) throw new Error(error.message);
      break;
    }

    case "charge.refunded": {
      const charge = event.data.object;
      const id = paymentId(charge.payment_intent);
      if (!id || !(await isOurs(id))) break;
      const { error } = await db.rpc("record_refund", { p_payment: id, p_refunded_cents: charge.amount_refunded });
      if (error) throw new Error(error.message);
      break;
    }

    case "charge.dispute.created": {
      const id = paymentId(event.data.object.payment_intent);
      if (!id) break;
      const { error } = await db
        .from("orders")
        .update({ needs_review: "Payment disputed: answer it in Stripe" })
        .eq("provider_payment", id);
      if (error) throw new Error(error.message);
      break;
    }
  }
  return Response.json({ received: true });

  async function isOurs(payment: string) {
    const { data, error } = await db.from("orders").select("id").eq("provider_payment", payment).maybeSingle();
    if (error) throw new Error(error.message);
    return Boolean(data);
  }
}
