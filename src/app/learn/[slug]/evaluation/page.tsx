import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { submitEvaluation } from "@/app/actions/learning";
import { EvaluationForm } from "@/components/EvaluationForm";
import { loadCourseForLearner } from "@/lib/course-access";

export const metadata: Metadata = { title: "Course evaluation" };

export default async function EvaluationPage(props: PageProps<"/learn/[slug]/evaluation">) {
  const { slug } = await props.params;
  const { course, allDone, certificate, passedQuiz } = await loadCourseForLearner(slug, `/learn/${slug}/evaluation`);
  if (certificate) redirect(`/certificates/${certificate.id}`);
  if (!allDone || !passedQuiz) redirect(`/learn/${slug}/quiz`);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Link href={`/learn/${slug}`} className="text-sm text-muted hover:text-brand">
        ← {course.title}
      </Link>
      <h1 className="mt-4 font-display text-3xl font-bold text-navy">Course evaluation</h1>
      <p className="mt-2 mb-8 text-muted">You passed the assessment. Rate the course to get your certificate.</p>
      <EvaluationForm action={submitEvaluation.bind(null, slug)} />
    </div>
  );
}
