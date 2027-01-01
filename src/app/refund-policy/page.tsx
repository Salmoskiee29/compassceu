import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Refund policy" };

export default function RefundPolicyPage() {
  return (
    <LegalPage
      title="Refund and Cancellation Policy"
      updated="January 1, 2027"
      body={() => `
## When you can get a refund
You can ask for a full refund within 30 days of buying a course, as long as no certificate has been issued for it.

For bundles and All Access, every course in the order must be without a certificate.

## When you can't
- A certificate has already been issued for the course.
- More than 30 days have passed.

If a technical problem on our side kept you from finishing a course, contact us even if one of these applies.

## How to ask
[Send us a message](/contact) with the email on your account and your order number. Approved refunds go back to the card you used. Your bank may take 5 to 10 business days to show it.

## After a refund
Your access to the refunded course ends. Online courses are self-paced, so there is no class date to miss or reschedule.
`}
    />
  );
}
