import type { Metadata } from "next";
import Link from "next/link";
import { NotConnected, PageHeader, StatCard, StatusBadge, Table, Td } from "@/components/admin/AdminUi";
import { requireAdmin } from "@/lib/admin";
import { adminDb, formatCents, formatDateTime, getPeople, type EnrollmentRow } from "@/lib/admin-data";
import { courseTitles } from "@/lib/catalog";
import { paymentMode } from "@/lib/payments";

export const metadata: Metadata = { title: "Dashboard" };

const DAY = 24 * 60 * 60 * 1000;

export default async function AdminDashboardPage() {
  await requireAdmin("/admin");
  const db = adminDb();
  if (!db) {
    return (
      <>
        <PageHeader title="Dashboard" description="Sales, learners and certificates at a glance." />
        <NotConnected />
      </>
    );
  }

  // eslint-disable-next-line react-hooks/purity -- server component, rendered per request
  const since = new Date(Date.now() - 30 * DAY).toISOString();

  const [learnersRes, newLearnersRes, enrollRes, certRes, attemptRes] = await Promise.all([
    db.from("profiles").select("id", { count: "exact", head: true }),
    db.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", since),
    db
      .from("enrollments")
      .select("id, user_id, course_slug, amount_cents, currency, payment_ref, status, created_at")
      .order("created_at", { ascending: false })
      .range(0, 9999),
    db.from("certificates").select("ceus").is("revoked_at", null).range(0, 9999),
    db.from("quiz_attempts").select("passed").range(0, 9999),
  ]);
  const failed = [learnersRes, newLearnersRes, enrollRes, certRes, attemptRes].find((r) => r.error);
  if (failed?.error) throw new Error(`Couldn't load the dashboard: ${failed.error.message}`);

  const enrollments = (enrollRes.data ?? []) as EnrollmentRow[];
  const paid = enrollments.filter((e) => e.status === "paid");
  // Test orders never count as real revenue once Stripe is on.
  const sales = paymentMode() === "stripe" ? paid.filter((e) => !e.payment_ref?.startsWith("TEST-")) : paid;
  const revenue = sales.reduce((s, e) => s + e.amount_cents, 0);
  const revenue30 = sales.filter((e) => e.created_at >= since).reduce((s, e) => s + e.amount_cents, 0);
  const refunded = enrollments.length - paid.length;

  const certs = (certRes.data ?? []) as { ceus: number }[];
  const ceus = certs.reduce((s, c) => s + Number(c.ceus), 0);

  const attempts = (attemptRes.data ?? []) as { passed: boolean }[];
  const passRate = attempts.length ? Math.round((attempts.filter((a) => a.passed).length / attempts.length) * 100) : null;

  const bySlug = new Map<string, number>();
  for (const e of paid) bySlug.set(e.course_slug, (bySlug.get(e.course_slug) ?? 0) + 1);
  const topCourses = [...bySlug.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  const title = await courseTitles();
  const recent = enrollments.slice(0, 8);
  const people = await getPeople(recent.map((e) => e.user_id));

  return (
    <>
      <PageHeader title="Dashboard" description="Sales, learners and certificates at a glance." />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Learners"
          value={String(learnersRes.count ?? 0)}
          hint={`+${newLearnersRes.count ?? 0} in the last 30 days`}
        />
        <StatCard
          label="Paid enrollments"
          value={String(paid.length)}
          hint={refunded ? `${refunded} refunded` : "No refunds"}
        />
        <StatCard label="Revenue" value={formatCents(revenue)} hint={`${formatCents(revenue30)} in the last 30 days${paymentMode() === "stripe" ? "" : " · test mode"}`} />
        <StatCard
          label="Certificates issued"
          value={String(certs.length)}
          hint={`${ceus.toLocaleString("en-US")} contact hours · ${passRate === null ? "no quiz attempts yet" : `${passRate}% quiz pass rate`}`}
        />
      </div>

      <div className="mt-10 grid gap-8 xl:grid-cols-3">
        <section className="xl:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-navy">Recent enrollments</h2>
            <Link href="/admin/enrollments" className="text-sm font-medium text-brand hover:underline">
              View all →
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No enrollments yet.</p>
          ) : (
            <Table head={["Date", "Learner", "Course", "Amount", "Status"]}>
              {recent.map((e) => {
                const p = people.get(e.user_id);
                return (
                  <tr key={e.id}>
                    <Td className="whitespace-nowrap">{formatDateTime(e.created_at)}</Td>
                    <Td>
                      <Link href={`/admin/learners/${e.user_id}`} className="font-medium hover:text-brand hover:underline">
                        {p?.full_name || p?.email || "Unknown"}
                      </Link>
                    </Td>
                    <Td>{title(e.course_slug)}</Td>
                    <Td>{formatCents(e.amount_cents)}</Td>
                    <Td>
                      <StatusBadge status={e.status} />
                    </Td>
                  </tr>
                );
              })}
            </Table>
          )}
        </section>

        <section>
          <h2 className="font-display text-lg font-bold text-navy">Top courses</h2>
          {topCourses.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No sales yet.</p>
          ) : (
            <ol className="mt-4 divide-y divide-line rounded-xl border border-line">
              {topCourses.map(([slug, count], i) => (
                <li key={slug} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="min-w-0">
                    <span className="mr-2 text-muted">{i + 1}.</span>
                    {title(slug)}
                  </span>
                  <span className="shrink-0 font-semibold">{count}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}
