"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { readCart, writeCart } from "@/lib/cart";
import { getOwnedSlugs } from "@/lib/learning";
import { getOfferContext } from "@/lib/offers-data";
import { completeInstantOrder, startStripeCheckout } from "@/lib/orders";
import { paymentMode } from "@/lib/payments";
import { quoteCart } from "@/lib/pricing";

/**
 * Checks out the cart, or one course when `slug` is given ("Enroll now").
 * The price is always recomputed here; nothing from the browser is trusted.
 */
export async function checkout(slug: string | null) {
  const user = await requireUser(slug ? `/checkout/${slug}` : "/checkout");
  const [ctx, owned, cart] = await Promise.all([getOfferContext(), getOwnedSlugs(user.id), slug ? [`c:${slug}`] : readCart()]);
  const quote = quoteCart(cart, ctx, owned);
  if (quote.courses.length === 0) redirect(slug ? `/learn/${slug}` : "/cart");

  let to: string;
  const mode = paymentMode();
  if (quote.total === 0) {
    await completeInstantOrder(user.id, quote, "free");
    to = slug ? `/learn/${slug}?welcome=1` : "/dashboard?welcome=1";
  } else if (mode === "test") {
    await completeInstantOrder(user.id, quote, "test");
    to = slug ? `/learn/${slug}?welcome=1` : "/dashboard?welcome=1";
  } else if (mode === "stripe") {
    // The cart is emptied on /checkout/success, so a cancelled payment keeps it.
    redirect(await startStripeCheckout(user, quote));
  } else {
    throw new Error("Payments aren't available yet.");
  }

  if (!slug) await writeCart([]);
  revalidatePath("/", "layout");
  redirect(to);
}
