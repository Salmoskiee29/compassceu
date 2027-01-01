import type { Metadata } from "next";
import Link from "next/link";
import { Empty, NotConnected, PageHeader, Pagination, StatusBadge, Table, Td, withParams } from "@/components/admin/AdminUi";
import { EnrollmentAction } from "@/components/admin/EnrollmentAction";
import { requireAdmin } from "@/lib/admin";
import {
  adminDb,
  formatCents,
  formatDateTime,
  getPeople,
  one,
  pageFrom,
  PER_PAGE,
  type EnrollmentRow,
} from "@/lib/admin-data";
import { courseTitles, getAllCourses } from "@/lib/catalog";

export const metadata: Metadata = { title: "Enrollments" };

export default async function AdminEnrollmentsPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin("/admin/enrollments");
  const description = "Every course purchase. Refunding removes access to that course and revokes its certificate.";

  const db = adminDb();
  if (!db) return <><PageHeader title="Enrollments" description={description} /><NotConnected /></>;

  const sp = await props.searchParams;
  const page = pageFrom(sp.page);
  const rawStatus = one(sp.status);
  const status = rawStatus === "paid" || rawStatus === "refunded" ? rawStatus : undefined;
  const rawCourse = one(sp.course);
  const [courses, title] = await Promise.all([getAllCourses(), courseTitles()]);
  const course = courses.some((c) => c.slug === rawCourse) ? rawCourse : undefined;

  let query = db
    .from("enrollments")
    .select("id, user_id, course_slug, amount_cents, currency, payment_ref, status, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PER_PAGE, page * PER_PAGE - 1);
  if (status) query = query.eq("status", status);
  if (course) query = query.eq("course_slug", course);

  const { data, count, error } = await query;
  if (error) throw new Error(`Couldn't load enrollments: ${error.message}`);

  const rows = (data ?? []) as EnrollmentRow[];
  const total = count ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / PER_PAGE));
  const people = await getPeople(rows.map((r) => r.user_id));
  const href = (p: number) => withParams("/admin/enrollments", { status, course, page: p });

  return (
    <>
      <PageHeader title="Enrollments" description={description} aside={`${total} total`} />

      <form method="get" className="mt-6 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-muted">Status</span>
          <select name="status" defaultValue={status ?? ""} className="input !w-auto">
            <option value="">All</option>
            <option value="paid">Paid</option>
            <option value="refunded">Refunded</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-muted">Course</span>
          <select name="course" defaultValue={course ?? ""} className="input !w-auto max-w-xs">
            <option value="">All courses</option>
            {courses.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="rounded-lg bg-navy-solid px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-solid-hover">
          Filter
        </button>
        {(status || course) && (
          <Link href="/admin/enrollments" className="py-2.5 text-sm font-medium text-brand hover:underline">
            Clear
          </Link>
        )}
      </form>

      {rows.length === 0 ? (
        <Empty>{status || course ? "No enrollments match these filters." : "No enrollments yet."}</Empty>
      ) : (
        <Table head={["Date", "Learner", "Course", "Amount", "Payment ref", "Status", ""]}>
          {rows.map((e) => {
            const p = people.get(e.user_id);
            return (
              <tr key={e.id}>
                <Td className="whitespace-nowrap">{formatDateTime(e.created_at)}</Td>
                <Td>
                  <Link href={`/admin/learners/${e.user_id}`} className="font-medium hover:text-brand hover:underline">
                    {p?.full_name || p?.email || "Unknown"}
                  </Link>
                  {p?.full_name && p.email && <div className="text-xs text-muted">{p.email}</div>}
                </Td>
                <Td>{title(e.course_slug)}</Td>
                <Td>{formatCents(e.amount_cents)}</Td>
                <Td className="font-mono text-xs">{e.payment_ref ?? "—"}</Td>
                <Td>
                  <StatusBadge status={e.status} />
                </Td>
                <Td>
                  <EnrollmentAction id={e.id} status={e.status} paymentRef={e.payment_ref} amount={e.amount_cents} />
                </Td>
              </tr>
            );
          })}
        </Table>
      )}

      <Pagination page={page} lastPage={lastPage} href={href} />
    </>
  );
}
