import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckoutPanel } from "@/components/CheckoutPanel";
import { getProfile, requireUser } from "@/lib/auth";
import { getOwnedSlugs } from "@/lib/learning";
import { getOfferContext } from "@/lib/offers-data";
import { quoteCart } from "@/lib/pricing";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage(props: PageProps<"/checkout/[slug]">) {
  const { slug } = await props.params;
  const user = await requireUser(`/checkout/${slug}`);
  const [offers, owned] = await Promise.all([getOfferContext(), getOwnedSlugs(user.id)]);
  if (owned.has(slug)) redirect(`/learn/${slug}`);
  const quote = quoteCart([`c:${slug}`], offers, owned);
  if (quote.courses.length === 0) notFound();

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <Link href={`/courses/${slug}`} className="text-sm text-muted hover:text-brand">
        ← Back to course
      </Link>
      <h1 className="mt-4 font-display text-3xl font-bold text-navy">Checkout</h1>
      <CheckoutPanel quote={quote} slug={slug} profile={await getProfile()} />
    </div>
  );
}
