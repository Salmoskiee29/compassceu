import Link from "next/link";
import { checkout } from "@/app/actions/checkout";
import { CartSummary } from "@/components/CartSummary";
import { SubmitButton } from "@/components/ui";
import type { Profile } from "@/lib/auth";
import { formatPrice } from "@/lib/courses";
import { paymentMode } from "@/lib/payments";
import type { CartQuote } from "@/lib/pricing";

/** Order summary + pay button, used for the cart and for "Enroll now". */
export function CheckoutPanel({ quote, slug, profile }: { quote: CartQuote; slug: string | null; profile: Profile | null }) {
  const free = quote.total === 0;
  const mode = paymentMode();

  return (
    <div className="mt-8 grid gap-6 md:grid-cols-5">
      <section className="rounded-2xl border border-line p-6 md:col-span-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">Order summary</h2>
        <div className="mt-2">
          <CartSummary quote={quote} editable={false} />
        </div>
        <dl className="mt-6 space-y-1 text-sm">
          <div className="flex gap-2">
            <dt className="text-muted">Learner:</dt>
            <dd>{profile?.full_name || profile?.email}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted">Email:</dt>
            <dd>{profile?.email}</dd>
          </div>
        </dl>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6 md:col-span-2">
        {!free && mode === "closed" ? (
          <p className="text-sm">
            Payments aren&apos;t open yet. Please check back soon, or{" "}
            <Link href="/contact" className="font-medium text-brand hover:underline">
              contact us
            </Link>
            .
          </p>
        ) : (
          <>
            {!free && mode === "test" && (
              <>
                <p className="inline-block rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent">TEST MODE</p>
                <p className="mt-3 mb-6 text-sm text-muted">This button enrolls you right away for testing. No card is charged.</p>
              </>
            )}
            {!free && mode === "stripe" && (
              <p className="mb-6 text-sm text-muted">You&apos;ll enter your card on Stripe&apos;s secure page, then come back here.</p>
            )}
            <form action={checkout.bind(null, slug)}>
              <SubmitButton pendingLabel="Processing…" className="w-full">
                {free ? "Enroll for free" : mode === "test" ? `Complete test payment · ${formatPrice(quote.total)}` : `Pay ${formatPrice(quote.total)}`}
              </SubmitButton>
            </form>
            <p className="mt-4 text-xs text-muted">
              By continuing you agree to our{" "}
              <Link href="/terms" className="text-brand hover:underline">
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/refund-policy" className="text-brand hover:underline">
                Refund Policy
              </Link>
              .
            </p>
          </>
        )}
      </section>
    </div>
  );
}
