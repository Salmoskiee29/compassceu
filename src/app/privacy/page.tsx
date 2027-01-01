import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="January 1, 2027"
      body={(s) => `
This page explains what ${s.providerName} collects and why.

## What we collect
- **Account:** your name, email, profession and license or certificate number.
- **Learning records:** courses, lesson progress and time, quiz results, evaluations and certificates.
- **Orders:** what you bought, the amount and the payment reference. Stripe handles your card. We never see or store the full card number.
- **Messages:** what you send through the contact form, with a scrambled form of your internet address to limit spam.

## How we use it
- To run your courses, issue and verify certificates, answer you and send receipts.
- To keep the attendance records that California boards require from continuing education providers.
- We don't sell your personal information or use it for advertising.

## Who can see it
- **Service providers** that run the site for us: Supabase (database and sign-in), Netlify (hosting), Resend (email) and Stripe (payments).
- **Licensing boards,** when they ask for course records or audit us.
- **Anyone with your certificate ID** can see the name, course, hours and date on that certificate.

## Cookies
We use cookies only to keep you signed in and to remember your cart.

## How long we keep it
We keep course and certificate records for at least 4 years after you finish a course. We can't delete those records earlier, even if you close your account.

## Your choices
You can change your details in Account. To ask for a copy of your data, or to delete what we aren't required to keep, [contact us](/contact).
`}
    />
  );
}
