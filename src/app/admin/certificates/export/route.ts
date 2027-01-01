import { requireAdmin } from "@/lib/admin";
import { adminDb, csvCell, getPeople } from "@/lib/admin-data";
import { courseTitles } from "@/lib/catalog";

const BATCH = 1000;
const COLUMNS =
  "id, user_id, course_slug, course_title, course_version, holder_name, license_number, profession, ceus, instructor_name, provider_line, issued_at, revoked_at, revoke_reason";

type Row = Record<string, string | number | null> & { user_id: string; course_slug: string };

/** Every certificate as CSV: the attendance record boards ask for. */
export async function GET() {
  await requireAdmin("/admin/certificates");
  const db = adminDb();
  if (!db) return new Response("Supabase isn't connected.", { status: 503 });

  const rows: Row[] = [];
  for (let from = 0; ; from += BATCH) {
    const { data, error } = await db.from("certificates").select(COLUMNS).order("issued_at").order("id").range(from, from + BATCH - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data as unknown as Row[]));
    if (data.length < BATCH) break;
  }

  const emails = new Map<string, string>();
  const ids = [...new Set(rows.map((r) => r.user_id))];
  for (let i = 0; i < ids.length; i += 100) {
    for (const [id, p] of await getPeople(ids.slice(i, i + 100))) emails.set(id, p.email ?? "");
  }
  const title = await courseTitles();

  const head = ["Certificate ID", "Name", "Email", "Profession", "License no.", "Course", "Version", "Contact hours", "Instructor", "Provider approval", "Completed (UTC)", "Revoked (UTC)", "Revoke reason"];
  const lines = rows.map((r) => [
    r.id, r.holder_name, emails.get(r.user_id), r.profession, r.license_number, r.course_title ?? title(r.course_slug), r.course_version,
    r.ceus, r.instructor_name, r.provider_line, r.issued_at, r.revoked_at, r.revoke_reason,
  ]);
  const csv = "\uFEFF" + [head, ...lines].map((l) => l.map(csvCell).join(",")).join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="compassceu-records-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
