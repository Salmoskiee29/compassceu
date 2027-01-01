import Link from "next/link";
import { removeFromCart } from "@/app/actions/cart";
import { formatPrice, hoursLabel } from "@/lib/courses";
import type { CartQuote } from "@/lib/pricing";

const tags = { course: null, bundle: "Bundle", membership: "All courses" } as const;

/** Line items + totals for the cart and checkout pages. */
export function CartSummary({ quote, editable }: { quote: CartQuote; editable: boolean }) {
  const count = quote.courses.length;
  return (
    <div>
      <ul className="divide-y divide-line">
        {quote.lines.map((line) => (
          <li key={line.id} className="flex items-start gap-4 py-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {tags[line.kind] && (
                  <span className="rounded-full bg-[#f6ecd9] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#8a5a12]">
                    {tags[line.kind]}
                  </span>
                )}
                {line.href ? (
                  <Link href={line.href} className="font-semibold hover:text-brand">
                    {line.title}
                  </Link>
                ) : (
                  <p className="font-semibold">{line.title}</p>
                )}
              </div>
              <p className="mt-1 text-sm text-muted">{line.meta}</p>
              {line.covered && <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">{line.covered}</p>}
              {line.notice && <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">{line.notice}</p>}
              {editable && (
                <form action={removeFromCart} className="mt-1">
                  <input type="hidden" name="item" value={line.id} />
                  <button type="submit" className="text-xs font-medium text-muted underline-offset-2 hover:text-red-600 hover:underline">
                    Remove
                  </button>
                </form>
              )}
            </div>
            <p className={`shrink-0 font-semibold ${line.covered ? "text-muted line-through" : ""}`}>{formatPrice(line.listPrice)}</p>
          </li>
        ))}
      </ul>

      <dl className="space-y-2 border-t border-line pt-4 text-sm">
        {quote.deal && (
          <div className="flex justify-between rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800">
            <dt>Design a Deal ({quote.deal.label})</dt>
            <dd className="font-semibold">−{formatPrice(quote.deal.savings)}</dd>
          </div>
        )}
        {quote.hoursToDeal > 0 && (
          <p className="rounded-lg bg-surface px-3 py-2 text-muted">
            Add {hoursLabel(quote.hoursToDeal)} of single courses to unlock Design a Deal pricing.
          </p>
        )}
        <div className="flex justify-between pt-1 text-base font-bold">
          <dt>Total (USD)</dt>
          <dd>{formatPrice(quote.total)}</dd>
        </div>
        <p className="text-xs text-muted">
          You&apos;ll get {count} new course{count === 1 ? "" : "s"}.
        </p>
      </dl>
    </div>
  );
}
