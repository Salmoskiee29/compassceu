import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { formatDate } from "@/lib/learning";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Learners · Admin",
  robots: { index: false, follow: false },
};

const PER_PAGE = 50;

type LearnerRow = {
  id: string;
  email: string | null;
  full_name: string;
  profession: string | null;
  license_number: string | null;
  role: string;
  created_at: string;
  email_confirmed: boolean;
  total: number;
};

export default async function AdminLearnersPage(props: PageProps<"/admin">) {
  await requireAdmin("/admin");

  const { page: pageParam } = await props.searchParams;
  const raw = Array.isArray(pageParam) ? pageParam[0] : pageParam;
  const page = Math.max(1, Number(raw) || 1);

  // admin_list_learners is a security-definer function reachable only with the
  // secret key — it joins profiles with the email in auth.users. See schema.sql.
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("admin_list_learners", {
    p_limit: PER_PAGE,
    p_offset: (page - 1) * PER_PAGE,
  });
  if (error) throw new Error(`Couldn't load learners: ${error.message}`);

  const learners = (data ?? []) as LearnerRow[];
  const total = learners[0]?.total ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / PER_PAGE));
  const firstOnPage = (page - 1) * PER_PAGE + 1;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Admin</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy">Learners</h1>
          <p className="mt-2 text-muted">Everyone with an account, newest sign-ups first.</p>
        </div>
        <p className="text-sm text-muted">
          {total === 0
            ? "No learners yet"
            : `${firstOnPage}–${firstOnPage + learners.length - 1} of ${total}`}
        </p>
      </div>

      {learners.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-line p-12 text-center">
          <p className="font-semibold">
            {page > 1 ? "Nothing on this page." : "No one has created an account yet."}
          </p>
          {page > 1 && (
            <Link href="/admin" className="mt-4 inline-block text-sm font-medium text-brand hover:underline">
              ← Back to the first page
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Profession</th>
                <th className="px-4 py-3 font-medium">License no.</th>
                <th className="px-4 py-3 font-medium">Signed up</th>
                <th className="px-4 py-3 font-medium">Confirmed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {learners.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3">
                    <span className="font-medium">{l.full_name || "—"}</span>
                    {l.role === "admin" && (
                      <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand">
                        admin
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">{l.email ?? "—"}</td>
                  <td className="px-4 py-3">{l.profession ?? "—"}</td>
                  <td className="px-4 py-3 font-mono">{l.license_number ?? "—"}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDate(l.created_at)}</td>
                  <td className="px-4 py-3">
                    {l.email_confirmed ? (
                      <span className="text-green-700 dark:text-green-400">✓</span>
                    ) : (
                      <span className="text-muted">pending</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {lastPage > 1 && (
        <nav className="mt-6 flex items-center justify-between gap-4" aria-label="Pagination">
          {page > 1 ? (
            <Link
              href={`/admin?page=${page - 1}`}
              className="rounded-lg border border-navy px-5 py-2.5 text-sm font-semibold text-navy hover:bg-navy/5"
            >
              ← Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted">
            Page {page} of {lastPage}
          </span>
          {page < lastPage ? (
            <Link
              href={`/admin?page=${page + 1}`}
              className="rounded-lg border border-navy px-5 py-2.5 text-sm font-semibold text-navy hover:bg-navy/5"
            >
              Next →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
