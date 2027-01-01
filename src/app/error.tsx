"use client";

import Link from "next/link";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="font-display text-2xl font-bold text-navy">Something went wrong</h1>
      <p className="mt-3 text-muted">Your progress is saved. Try again, or contact us if it keeps happening.</p>
      {error.digest && <p className="mt-2 font-mono text-xs text-muted">Error code: {error.digest}</p>}
      <div className="mt-8 flex justify-center gap-3">
        <button type="button" onClick={reset} className="rounded-lg bg-navy-solid px-6 py-3 font-semibold text-white hover:bg-navy-solid-hover">
          Try again
        </button>
        <Link href="/contact" className="rounded-lg border border-navy px-6 py-3 font-semibold text-navy hover:bg-navy/5">
          Contact us
        </Link>
      </div>
    </div>
  );
}
