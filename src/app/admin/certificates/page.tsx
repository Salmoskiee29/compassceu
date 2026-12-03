import type { Metadata } from "next";
import Link from "next/link";
import { Empty, NotConnected, PageHeader, Pagination, Table, Td, withParams } from "@/components/admin/AdminUi";
import { requireAdmin } from "@/lib/admin";
import { adminDb, one, pageFrom, PER_PAGE, type CertificateRow } from "@/lib/admin-data";
import { getCourse } from "@/lib/courses";
import { formatDate } from "@/lib/learning";

export const metadata: Metadata = { title: "Certificates" };

export default async function AdminCertificatesPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin("/admin/certificates");
  const description = "Certificates issued when a learner passes a course's final assessment.";

  const db = adminDb();
  if (!db) return <><PageHeader title="Certificates" description={description} /><NotConnected /></>;

  const sp = await props.searchParams;
  const page = pageFrom(sp.page);
  // Letters, digits, spaces, dots, apostrophes and dashes only — keeps the
  // PostgREST `or` filter below safe from injected commas/parentheses.
  const q = (one(sp.q) ?? "").replace(/[^\p{L}\p{N} .'-]/gu, "").trim().slice(0, 60);

  let query = db
    .from("certificates")
    .select("id, user_id, course_slug, holder_name, license_number, ceus, issued_at", { count: "exact" })
    .order("issued_at", { ascending: false })
    .range((page - 1) * PER_PAGE, page * PER_PAGE - 1);
  if (q) query = query.or(`id.ilike.%${q}%,holder_name.ilike.%${q}%,license_number.ilike.%${q}%`);

  const { data, count, error } = await query;
  if (error) throw new Error(`Couldn't load certificates: ${error.message}`);

  const rows = (data ?? []) as CertificateRow[];
  const total = count ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <>
      <PageHeader title="Certificates" description={description} aside={`${total} ${q ? "found" : "issued"}`} />

      <form method="get" className="mt-6 flex flex-wrap gap-3">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Certificate ID, name or license no."
          className="input max-w-sm"
          aria-label="Search certificates"
        />
        <button type="submit" className="rounded-lg bg-navy-solid px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-solid-hover">
          Search
        </button>
        {q && (
          <Link href="/admin/certificates" className="py-2.5 text-sm font-medium text-brand hover:underline">
            Clear
          </Link>
        )}
      </form>

      {rows.length === 0 ? (
        <Empty>{q ? `No certificates match “${q}”.` : "No certificates issued yet."}</Empty>
      ) : (
        <Table head={["Certificate ID", "Holder", "License no.", "Course", "CEUs", "Issued"]}>
          {rows.map((c) => (
            <tr key={c.id}>
              <Td className="font-mono text-xs">{c.id}</Td>
              <Td>
                <Link href={`/admin/learners/${c.user_id}`} className="font-medium hover:text-brand hover:underline">
                  {c.holder_name || "—"}
                </Link>
              </Td>
              <Td className="font-mono">{c.license_number ?? "—"}</Td>
              <Td>{getCourse(c.course_slug)?.title ?? c.course_slug}</Td>
              <Td>{Number(c.ceus)}</Td>
              <Td className="whitespace-nowrap">{formatDate(c.issued_at)}</Td>
            </tr>
          ))}
        </Table>
      )}

      <Pagination page={page} lastPage={lastPage} href={(p) => withParams("/admin/certificates", { q, page: p })} />
    </>
  );
}
