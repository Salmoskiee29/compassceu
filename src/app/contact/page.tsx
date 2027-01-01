import type { Metadata } from "next";
import { ContactForm } from "@/components/ContactForm";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get in touch with the CompassCEU team.",
};

export default async function ContactPage() {
  const s = await getSettings();
  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 lg:grid-cols-5">
      <div className="lg:col-span-2">
        <h1 className="text-3xl font-bold">Contact us</h1>
        <p className="mt-3 text-muted">
          Questions about courses, group enrollment, or accreditation? Send us a
          message and we&apos;ll reply by email.
        </p>
        <ul className="mt-8 space-y-4 text-sm">
          {s.supportEmail && <li><span className="block text-muted">Email</span><a href={`mailto:${s.supportEmail}`} className="hover:text-brand">{s.supportEmail}</a></li>}
          {s.supportHours && <li><span className="block text-muted">Office hours</span>{s.supportHours}</li>}
          {s.address && <li><span className="block text-muted">Address</span>{s.address}</li>}
          <li><span className="block text-muted">Institutions</span>Ask about group rates for hospitals and schools.</li>
        </ul>
      </div>
      <div className="rounded-xl border border-line p-6 lg:col-span-3">
        <ContactForm />
      </div>
    </div>
  );
}
