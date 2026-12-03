import type { Metadata } from "next";
import Link from "next/link";
import { NotConnected, PageHeader, Table, Td } from "@/components/admin/AdminUi";
import { requireAdmin } from "@/lib/admin";
import { adminDb, formatCents } from "@/lib/admin-data";
import { courses, formatPrice } from "@/lib/courses";

export const metadata: Metadata = { title: "Courses" };

type Stats = { paid: number; refunded: number; revenue: number; certs: number };

export default async function AdminCoursesPage() {
  await requireAdmin("/admin/courses");

  const db = adminDb();
  const stats = new Map<string, Stats>();
  const get = (slug: string) => {
    let s = stats.get(slug);
    if (!s) stats.set(slug, (s = { paid: 0, refunded: 0, revenue: 0, certs: 0 }));
    return s;
  };

  if (db) {
    const [enr, cer] = await Promise.all([
      db.from("enrollments").select("course_slug, status, amount_cents").range(0, 9999),
      db.from("certificates").select("course_slug").range(0, 9999),
    ]);
    if (enr.error) throw new Error(`Couldn't load enrollments: ${enr.error.message}`);
    if (cer.error) throw new Error(`Couldn't load certificates: ${cer.error.message}`);

    for (const e of (enr.data ?? []) as { course_slug: string; status: string; amount_cents: number }[]) {
      const s = get(e.course_slug);
      if (e.status === "paid") {
        s.paid++;
        s.revenue += e.amount_cents;
      } else s.refunded++;
    }
    for (const c of (cer.data ?? []) as { course_slug: string }[]) get(c.course_slug).certs++;
  }

  const rows = [...courses].sort((a, b) => (stats.get(b.slug)?.paid ?? 0) - (stats.get(a.slug)?.paid ?? 0));

  return (
    <>
      <PageHeader
        title="Courses"
        description="The catalog and how each course is selling. Course details are edited in src/lib/courses.ts for now."
        aside={`${courses.length} courses`}
      />
      {!db && <NotConnected />}

      <Table head={["Code", "Course", "For", "CEUs", "Hours", "Price", "Enrolled", "Refunded", "Revenue", "Certificates", "Completion"]}>
        {rows.map((c) => {
          const s = stats.get(c.slug);
          const completion = s && s.paid ? `${Math.round((s.certs / s.paid) * 100)}%` : "—";
          return (
            <tr key={c.slug}>
              <Td className="font-mono text-xs">{c.code}</Td>
              <Td>
                <Link href={`/courses/${c.slug}`} className="font-medium hover:text-brand hover:underline">
                  {c.title}
                </Link>
                <div className="text-xs text-muted">
                  {c.topic}
                  {c.isNew && " · New"}
                  {c.isFree && " · Free"}
                </div>
              </Td>
              <Td className="whitespace-nowrap">{[c.category, ...(c.alsoFor ?? [])].join(", ")}</Td>
              <Td>{c.units}</Td>
              <Td>{c.hours}</Td>
              <Td>{formatPrice(c.price)}</Td>
              <Td>{db ? (s?.paid ?? 0) : "—"}</Td>
              <Td>{db ? (s?.refunded ?? 0) : "—"}</Td>
              <Td>{db ? formatCents(s?.revenue ?? 0) : "—"}</Td>
              <Td>{db ? (s?.certs ?? 0) : "—"}</Td>
              <Td>{completion}</Td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
