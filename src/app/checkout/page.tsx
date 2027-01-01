import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckoutPanel } from "@/components/CheckoutPanel";
import { getProfile, requireUser } from "@/lib/auth";
import { readCart } from "@/lib/cart";
import { getOwnedSlugs } from "@/lib/learning";
import { getOfferContext } from "@/lib/offers-data";
import { quoteCart } from "@/lib/pricing";

export const metadata: Metadata = { title: "Checkout" };

export default async function CartCheckoutPage() {
  const user = await requireUser("/checkout");
  const [ids, offers, owned] = await Promise.all([readCart(), getOfferContext(), getOwnedSlugs(user.id)]);
  const quote = quoteCart(ids, offers, owned);
  if (quote.courses.length === 0) redirect("/cart");

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <Link href="/cart" className="text-sm text-muted hover:text-brand">
        ← Back to cart
      </Link>
      <h1 className="mt-4 font-display text-3xl font-bold text-navy">Checkout</h1>
      <CheckoutPanel quote={quote} slug={null} profile={await getProfile()} />
    </div>
  );
}
