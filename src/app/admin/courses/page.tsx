import type { Metadata } from "next";
import Link from "next/link";
import { createCourse, importSampleCourses } from "@/app/actions/admin";
import { Empty, NotConnected, PageHeader, StatusBadge, Table, Td } from "@/components/admin/AdminUi";
import { ConfirmSubmit } from "@/components/admin/ConfirmSubmit";
import { AdminField, AdminForm } from "@/components/admin/FormKit";
import { requireAdmin } from "@/lib/admin";
import { adminDb, formatCents } from "@/lib/admin-data";
import { parseDraft } from "@/lib/course-draft";
import { formatPrice } from "@/lib/courses";

export const metadata: Metadata = { title: "Courses" };

type Stats = { paid: number; revenue: number; certs: number };
type Row = { slug: string; code: string; status: string; current_version: number | null; draft: unknown };

export default async function AdminCoursesPage() {
  await requireAdmin("/admin/courses");
  const description = "Write, publish and update courses. Learners only see published versions.";
  const db = adminDb();
  if (!db) return <><PageHeader title="Courses" description={description} /><NotConnected /></>;

  const [list, enr, cer] = await Promise.all([
    db.from("courses").select("slug, code, status, current_version, draft").order("code"),
    db.from("enrollments").select("course_slug, amount_cents").eq("status", "paid").range(0, 9999),
    db.from("certificates").select("course_slug").is("revoked_at", null).range(0, 9999),
  ]);
  const failed = [list, enr, cer].find((r) => r.error);
  if (failed?.error) throw new Error(`Couldn't load courses: ${failed.error.message}`);

  const stats = new Map<string, Stats>();
  const get = (slug: string) => {
    let s = stats.get(slug);
    if (!s) stats.set(slug, (s = { paid: 0, revenue: 0, certs: 0 }));
    return s;
  };
  for (const e of (enr.data ?? []) as { course_slug: string; amount_cents: number }[]) {
    const s = get(e.course_slug);
    s.paid++;
    s.revenue += e.amount_cents;
  }
  for (const c of (cer.data ?? []) as { course_slug: string }[]) get(c.course_slug).certs++;
  const rows = (list.data ?? []) as Row[];

  return (
    <>
      <PageHeader title="Courses" description={description} aside={`${rows.length} courses`} />

      <details className="mt-6 rounded-xl border border-line p-5" open={rows.length === 0}>
        <summary className="cursor-pointer font-semibold">Add a course</summary>
        <div className="mt-4 max-w-xl">
          <AdminForm action={createCourse} submit="Create draft">
            <AdminField label="Title" name="title" required hint="The web address is made from this title and can't be changed later." />
            <AdminField label="Course number" name="code" required placeholder="e.g. 10301" />
          </AdminForm>
        </div>
      </details>

      {rows.length === 0 ? (
        <Empty>
          <p>No courses yet. Add one above, or start from the sample outlines.</p>
          <form action={importSampleCourses} className="mt-4">
            <ConfirmSubmit confirmText="Load the sample courses as unpublished drafts? You can edit or delete them.">Import sample courses as drafts</ConfirmSubmit>
          </form>
        </Empty>
      ) : (
        <Table head={["No.", "Course", "For", "Hours", "Price", "Status", "Enrolled", "Revenue", "Certificates"]}>
          {rows.map((r) => {
            const d = parseDraft(r.draft);
            const s = stats.get(r.slug);
            return (
              <tr key={r.slug}>
                <Td className="font-mono text-xs">{r.code}</Td>
                <Td>
                  <Link href={`/admin/courses/${r.slug}`} className="font-medium hover:text-brand hover:underline">
                    {d.title || r.slug}
                  </Link>
                  <div className="text-xs text-muted">
                    {d.lessons.length} lessons · {d.quiz.length} questions
                  </div>
                </Td>
                <Td className="whitespace-nowrap">{[d.category, ...d.alsoFor].join(", ")}</Td>
                <Td>{d.units}</Td>
                <Td>{d.price === 0 ? "Free" : formatPrice(d.price)}</Td>
                <Td>
                  <StatusBadge status={r.status} />
                  {r.current_version && <span className="ml-1 text-xs text-muted">v{r.current_version}</span>}
                </Td>
                <Td>{s?.paid ?? 0}</Td>
                <Td>{formatCents(s?.revenue ?? 0)}</Td>
                <Td>{s?.certs ?? 0}</Td>
              </tr>
            );
          })}
        </Table>
      )}
    </>
  );
}
