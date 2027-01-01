import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { fulfillStripeSession } from "@/lib/orders";
import { paymentMode, stripe } from "@/lib/payments";

export const metadata: Metadata = { title: "Payment" };

// Stripe sends the buyer back here. The webhook normally gives access first; this is the
// backup, so a slow webhook never leaves a paying learner waiting.
export default async function CheckoutSuccessPage(props: PageProps<"/checkout/success">) {
  const { session_id } = await props.searchParams;
  const user = await requireUser("/dashboard");

  let paid = false;
  if (paymentMode() === "stripe" && typeof session_id === "string" && /^cs_[A-Za-z0-9_]+$/.test(session_id)) {
    try {
      paid = await fulfillStripeSession(await stripe().checkout.sessions.retrieve(session_id), user.id);
    } catch (e) {
      console.error("[checkout success]", e instanceof Error ? e.message : e);
    }
  }
  if (paid) redirect("/checkout/done");

  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="font-display text-2xl font-bold text-navy">We&apos;re confirming your payment</h1>
      <p className="mt-3 text-muted">
        This can take a few minutes. Your courses will appear in My Courses as soon as it&apos;s confirmed. Please don&apos;t
        pay again.
      </p>
      <Link href="/dashboard" className="mt-8 inline-block rounded-lg bg-navy-solid px-6 py-3 font-semibold text-white">
        Go to My Courses
      </Link>
    </div>
  );
}
