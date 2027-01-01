const faqs = [
  {
    q: "What is a contact hour?",
    a: "The unit licensing boards use to count continuing education. California RNs and LVNs need 30 contact hours every 2-year renewal period. Each course page shows its hours and our provider approval status for your profession.",
  },
  {
    q: "How do I get my certificate?",
    a: "Finish the lessons, pass the final assessment and fill in a short evaluation. Your certificate is issued right away and can be verified online using its certificate ID.",
  },
  {
    q: "Can I learn at my own pace?",
    a: "Yes. All courses are self-paced and accessible on any device. Your progress is saved automatically.",
  },
  {
    q: "What payment methods do you accept?",
    a: "We accept major credit and debit cards through Stripe. Group rates are available for hospitals, agencies, and schools.",
  },
  {
    q: "Do you have courses for home health aides?",
    a: "Not at the moment. California's renewal form says home health aides may not complete their hours online, so we only list courses for RNs, LVNs and CNAs.",
  },
];

export function Faq() {
  return (
    <div className="divide-y divide-line rounded-xl border border-line bg-background">
      {faqs.map((f) => (
        <details key={f.q} className="group p-5">
          <summary className="flex cursor-pointer list-none items-center justify-between font-medium">
            {f.q}
            <span className="ml-4 text-brand transition group-open:rotate-45">+</span>
          </summary>
          <p className="mt-3 text-sm text-muted">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
