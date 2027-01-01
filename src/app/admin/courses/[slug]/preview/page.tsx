import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/Markdown";
import { requireAdmin } from "@/lib/admin";
import { adminDb } from "@/lib/admin-data";
import { parseDraft } from "@/lib/course-draft";
import { hoursLabel } from "@/lib/courses";

export const metadata: Metadata = { title: "Preview" };

/** The saved draft on one page, with quiz answers marked, for review before publishing. */
export default async function PreviewCoursePage(props: PageProps<"/admin/courses/[slug]/preview">) {
  const { slug } = await props.params;
  await requireAdmin(`/admin/courses/${slug}/preview`);
  const { data } = (await adminDb()?.from("courses").select("draft").eq("slug", slug).maybeSingle()) ?? { data: null };
  if (!data) notFound();
  const d = parseDraft(data.draft);

  return (
    <article className="max-w-3xl">
      <Link href={`/admin/courses/${slug}`} className="text-sm font-medium text-brand hover:underline">
        ← Back to editor
      </Link>
      <h1 className="mt-4 font-display text-3xl font-bold text-navy">{d.title}</h1>
      <p className="mt-2 text-muted">
        {hoursLabel(d.units)} · {[d.category, ...d.alsoFor].join(", ")}
      </p>
      <p className="mt-4">{d.summary}</p>
      <ul className="mt-4 list-disc pl-6 text-sm">
        {d.outcomes.map((o) => (
          <li key={o}>{o}</li>
        ))}
      </ul>
      {d.lessons.map((l, i) => (
        <section key={l.id} className="mt-10 border-t border-line pt-8">
          <p className="text-sm font-medium text-brand">
            Lesson {i + 1}
            {l.minMinutes > 0 && ` · at least ${l.minMinutes} min`}
          </p>
          <h2 className="mt-1 mb-4 font-display text-2xl font-bold text-navy">{l.title}</h2>
          <Markdown>{l.body}</Markdown>
        </section>
      ))}
      <section className="mt-10 border-t border-line pt-8">
        <h2 className="font-display text-2xl font-bold text-navy">Quiz ({d.passPercent}% to pass)</h2>
        <ol className="mt-4 list-decimal space-y-4 pl-6 text-sm">
          {d.quiz.map((q) => (
            <li key={q.id}>
              <p className="font-medium">{q.prompt}</p>
              <ul className="mt-1 space-y-0.5">
                {q.options.map((o, j) => (
                  <li key={j} className={j === q.answer ? "font-semibold text-green-700 dark:text-green-400" : "text-muted"}>
                    {j === q.answer ? "✓" : "○"} {o}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>
      {d.references && (
        <section className="mt-10 border-t border-line pt-8 text-sm">
          <h2 className="mb-3 font-semibold">References</h2>
          <Markdown>{d.references}</Markdown>
        </section>
      )}
    </article>
  );
}
