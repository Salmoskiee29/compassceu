import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { completeLesson } from "@/app/actions/learning";
import { LessonList } from "@/components/LessonList";
import { CompleteLesson } from "@/components/CompleteLesson";
import { Markdown } from "@/components/Markdown";
import { getCourse } from "@/lib/catalog";
import { loadCourseForLearner } from "@/lib/course-access";
import { createAdminClient } from "@/lib/supabase/admin";

export async function generateMetadata(props: PageProps<"/learn/[slug]/[lesson]">): Promise<Metadata> {
  const { slug } = await props.params;
  return { title: (await getCourse(slug))?.title ?? "Lesson" };
}

export default async function LessonPage(props: PageProps<"/learn/[slug]/[lesson]">) {
  const { slug, lesson: lessonId } = await props.params;
  const { lessons, done, allDone, certificate, course, user } = await loadCourseForLearner(slug, `/learn/${slug}/${lessonId}`);
  const index = lessons.findIndex((l) => l.id === lessonId);
  if (index < 0) notFound();
  const lesson = lessons[index];
  const prev = lessons[index - 1];
  const next = lessons[index + 1];
  const isDone = done.has(lesson.id);
  const blockedBy = isDone ? undefined : lessons.slice(0, index).find((l) => !done.has(l.id));

  // Opening the lesson starts its clock.
  let secondsSpent = 0;
  if (!isDone && !blockedBy) {
    const { data, error } = await createAdminClient().rpc("touch_lesson", {
      p_user: user.id,
      p_slug: slug,
      p_lesson: lesson.id,
      p_open: true,
    });
    if (error) throw new Error(`Couldn't open the lesson: ${error.message}`);
    secondsSpent = Number(data);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <nav className="text-sm text-muted">
        <Link href="/dashboard" className="hover:text-brand">
          My Courses
        </Link>
        <span className="mx-2">/</span>
        <Link href={`/learn/${slug}`} className="hover:text-brand">
          {course.title}
        </Link>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_320px]">
        <article>
          <p className="text-sm font-medium text-brand">
            Lesson {index + 1} of {lessons.length}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold text-navy">{lesson.title}</h1>

          <div className="mt-6">
            {blockedBy ? (
              <p className="rounded-2xl border border-dashed border-line p-8 text-center">
                🔒 Finish{" "}
                <Link href={`/learn/${slug}/${blockedBy.id}`} className="font-medium text-brand hover:underline">
                  {blockedBy.title}
                </Link>{" "}
                first.
              </p>
            ) : (
              <Markdown>{lesson.body}</Markdown>
            )}
          </div>

          {!next && !blockedBy && course.references && (
            <section className="mt-10 border-t border-line pt-6 text-sm">
              <h2 className="mb-3 font-semibold text-navy">References</h2>
              <Markdown>{course.references}</Markdown>
            </section>
          )}

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
            {prev ? (
              <Link href={`/learn/${slug}/${prev.id}`} className="text-sm font-medium text-brand hover:underline">
                ← {prev.title}
              </Link>
            ) : (
              <span />
            )}
            {!blockedBy && (
              <CompleteLesson
                key={lesson.id}
                slug={slug}
                lessonId={lesson.id}
                done={isDone}
                minSeconds={lesson.minMinutes * 60}
                secondsSpent={secondsSpent}
                action={completeLesson.bind(null, slug, lesson.id)}
                label={
                  isDone ? (next ? "Next lesson →" : "Go to assessment →") : next ? "Mark complete & continue →" : "Mark complete & take assessment →"
                }
              />
            )}
          </div>
        </article>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">Course content</h2>
          <LessonList
            slug={slug}
            lessons={lessons}
            done={done}
            currentId={lesson.id}
            quizUnlocked={allDone}
            passed={!!certificate}
          />
        </aside>
      </div>
    </div>
  );
}
