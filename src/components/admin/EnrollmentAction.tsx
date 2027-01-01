import { setEnrollmentStatus } from "@/app/actions/admin";
import { formatPrice } from "@/lib/courses";
import { ConfirmSubmit } from "./ConfirmSubmit";

/** "Refund" / "Restore" button for one enrollment. Card payments are refunded through Stripe. */
export function EnrollmentAction({ id, status, paymentRef, amount }: { id: string; status: string; paymentRef: string | null; amount: number }) {
  const card = Boolean(paymentRef?.startsWith("pi_")) && amount > 0;
  return status === "paid" ? (
    <form action={setEnrollmentStatus.bind(null, id, "refunded")}>
      <ConfirmSubmit
        tone="danger"
        confirmText={
          card
            ? `Refund ${formatPrice(amount / 100)} to the learner's card? They lose access to this course and its certificate is revoked. This can't be undone.`
            : "Remove access to this course? Its certificate is revoked. No card was charged, so no money moves."
        }
      >
        {card ? "Refund" : "Remove access"}
      </ConfirmSubmit>
    </form>
  ) : (
    <form action={setEnrollmentStatus.bind(null, id, "paid")}>
      <ConfirmSubmit confirmText="Give access back? The learner isn't charged again.">Restore access</ConfirmSubmit>
    </form>
  );
}
