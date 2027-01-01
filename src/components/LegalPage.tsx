import { Markdown } from "./Markdown";
import { getSettings, type Settings } from "@/lib/settings";

/** Shared layout for /terms, /privacy and /refund-policy. */
export async function LegalPage({ title, updated, body }: { title: string; updated: string; body: (s: Settings) => string }) {
  const s = await getSettings();
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="font-display text-3xl font-bold text-navy">{title}</h1>
      <p className="mt-2 text-sm text-muted">Last updated {updated}</p>
      {!s.legalApproved && (
        <p className="mt-6 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Draft. This page is waiting for the owner&apos;s approval and isn&apos;t in effect yet.
        </p>
      )}
      <div className="mt-8">
        <Markdown>{body(s)}</Markdown>
      </div>
      <p className="mt-10 border-t border-line pt-6 text-sm text-muted">
        {s.providerName}
        {s.address && `, ${s.address}`}
        {s.supportEmail && ` · ${s.supportEmail}`}
      </p>
    </div>
  );
}
