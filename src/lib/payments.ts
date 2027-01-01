import "server-only";
import Stripe from "stripe";

/**
 * stripe  real card payments (STRIPE_SECRET_KEY + STRIPE_WEBHOOK_SECRET are set)
 * test    instant "test payment" button: only in `npm run dev`, or with ALLOW_TEST_CHECKOUT=true
 * closed  paid courses can't be bought (production without Stripe)
 */
export type PaymentMode = "stripe" | "test" | "closed";

export function paymentMode(): PaymentMode {
  if (process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET) return "stripe";
  if (process.env.NODE_ENV !== "production" || process.env.ALLOW_TEST_CHECKOUT === "true") return "test";
  return "closed";
}

let client: Stripe | undefined;
export function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set.");
  // STRIPE_API_HOST is only for automated tests against a local stand-in.
  const host = process.env.STRIPE_API_HOST;
  client ??= new Stripe(key, host ? { host: host.split(":")[0], port: Number(host.split(":")[1]), protocol: "http" } : {});
  return client;
}
