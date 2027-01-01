import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Use"
      updated="January 1, 2027"
      body={(s) => `
These terms apply when you use ${s.providerName}. By creating an account or buying a course, you agree to them.

## Your account
- Give your real name and the correct license or certificate number. They are printed on your certificates.
- Keep your password private. You are responsible for what happens in your account.
- One account is for one person. Complete the lessons, quiz and evaluation yourself.

## Courses and contact hours
- Courses are education for healthcare professionals. They are not medical advice and do not replace your employer's policies or your own clinical judgment.
- Each course page shows its contact hours and our provider approval status for each profession. A course marked "approval pending" can't be used for renewal for that profession.
- Your licensing board decides what it accepts. Check its current rules before you renew.

## Certificates
- You get a certificate after you finish every lesson, pass the assessment and submit the evaluation.
- Anyone with your certificate ID can confirm your name, the course, the hours and the date on our verification page.
- We may revoke a certificate if the course was refunded, if someone else did the work, or if it was issued by mistake.

## Payments and access
- Prices are in US dollars. Refunds follow our [Refund Policy](/refund-policy).
- A purchase gives you access to the courses listed in your order. The All Access offer covers the courses in the catalog on the day you buy.
- Courses are for your own use. Don't copy, share or resell them.

## Changes and limits
- We may update or retire courses. You keep access to the version you enrolled in.
- We may suspend an account that breaks these terms.
- To the extent the law allows, our liability for a course is limited to what you paid for it.
- California law applies to these terms.
`}
    />
  );
}
