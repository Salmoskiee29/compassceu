import type { Metadata } from "next";
import { Empty, NotConnected, PageHeader, Table, Td } from "@/components/admin/AdminUi";
import { requireAdmin } from "@/lib/admin";
import { adminDb } from "@/lib/admin-data";
import { courseTitles } from "@/lib/catalog";
import { evaluationQuestions } from "@/lib/evaluation";
import { formatDate } from "@/lib/learning";

export const metadata: Metadata = { title: "Evaluations" };

type Row = { id: string; course_slug: string; ratings: Record<string, number>; minutes_spent: number | null; comments: string; created_at: string };

const mean = (n: number[]) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : 0);

export default async function EvaluationsPage() {
  await requireAdmin("/admin/evaluations");
  const description = "Average ratings (out of 5) and time reported by learners. Compare the time with the contact hours you award.";
  const db = adminDb();
  if (!db) return <><PageHeader title="Evaluations" description={description} /><NotConnected /></>;
  const { data, error } = await db
    .from("evaluations")
    .select("id, course_slug, ratings, minutes_spent, comments, created_at")
    .order("created_at", { ascending: false })
    .range(0, 9999);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Row[];
  const title = await courseTitles();
  const slugs = [...new Set(rows.map((r) => r.course_slug))].sort();
  const comments = rows.filter((r) => r.comments).slice(0, 50);

  return (
    <>
      <PageHeader title="Evaluations" description={description} aside={`${rows.length} received`} />
      {rows.length === 0 ? (
        <Empty>No evaluations yet.</Empty>
      ) : (
        <>
          <Table head={["Course", "Responses", "Objectives", "Relevant", "Current", "Clear", "Author", "Unbiased", "Avg. minutes"]}>
            {slugs.map((slug) => {
              const list = rows.filter((r) => r.course_slug === slug);
              return (
                <tr key={slug}>
                  <Td className="font-medium">{title(slug)}</Td>
                  <Td>{list.length}</Td>
                  {evaluationQuestions.map((q) => (
                    <Td key={q.id}>{mean(list.map((r) => r.ratings[q.id] ?? 0)).toFixed(1)}</Td>
                  ))}
                  <Td>{Math.round(mean(list.map((r) => r.minutes_spent ?? 0)))}</Td>
                </tr>
              );
            })}
          </Table>
          <h2 className="mt-10 font-display text-lg font-bold text-navy">Comments</h2>
          {comments.length === 0 && <p className="mt-3 text-sm text-muted">No comments yet.</p>}
          <ul className="mt-4 space-y-3">
            {comments.map((r) => (
              <li key={r.id} className="rounded-xl border border-line p-4 text-sm">
                <p className="text-xs text-muted">
                  {title(r.course_slug)} · {formatDate(r.created_at)}
                </p>
                <p className="mt-1 whitespace-pre-wrap">{r.comments}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
