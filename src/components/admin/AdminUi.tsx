// Small presentational pieces shared by the /admin pages (server components).

import Link from "next/link";

export function PageHeader({
  title,
  description,
  aside,
}: {
  title: string;
  description?: string;
  aside?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-navy sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-muted">{description}</p>}
      </div>
      {aside && <div className="text-sm text-muted">{aside}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-line p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold text-navy">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    paid: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
    refunded: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300",
    published: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
    revoked: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
    new: "bg-brand-soft text-brand",
    admin: "bg-brand-soft text-brand",
    passed: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
    failed: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${styles[status] ?? "bg-surface text-muted"}`}>
      {status}
    </span>
  );
}

export function NotConnected() {
  return (
    <div className="mt-8 rounded-2xl border border-dashed border-line p-8">
      <p className="font-semibold">Supabase isn&apos;t connected yet</p>
      <p className="mt-2 text-sm text-muted">
        Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
        <code className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> and{" "}
        <code className="font-mono">SUPABASE_SECRET_KEY</code> to <code className="font-mono">.env.local</code>, then
        restart <code className="font-mono">npm run dev</code>. Learners, enrollments and certificates will show up here.
      </p>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-8 rounded-2xl border border-dashed border-line p-12 text-center text-muted">{children}</div>
  );
}

export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="mt-6 overflow-x-auto rounded-xl border border-line">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface text-muted">
          <tr>
            {head.map((h, i) => (
              <th key={`${h}-${i}`} className="whitespace-nowrap px-4 py-3 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className = "" }: { children?: React.ReactNode; className?: string }) {
  return <td className={`px-4 py-3 align-top ${className}`}>{children}</td>;
}

export function Pagination({
  page,
  lastPage,
  href,
}: {
  page: number;
  lastPage: number;
  href: (page: number) => string;
}) {
  if (lastPage <= 1) return null;
  const btn = "rounded-lg border border-navy px-4 py-2 text-sm font-semibold text-navy hover:bg-navy/5";
  return (
    <nav className="mt-6 flex items-center justify-between gap-4" aria-label="Pagination">
      {page > 1 ? <Link href={href(page - 1)} className={btn}>← Previous</Link> : <span />}
      <span className="text-sm text-muted">
        Page {page} of {lastPage}
      </span>
      {page < lastPage ? <Link href={href(page + 1)} className={btn}>Next →</Link> : <span />}
    </nav>
  );
}

/** Builds "/path?a=1&b=2", skipping empty values. */
export function withParams(path: string, params: Record<string, string | number | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "" && !(k === "page" && v === 1)) qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `${path}?${s}` : path;
}
