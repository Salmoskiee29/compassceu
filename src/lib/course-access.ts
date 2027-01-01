import { notFound, redirect } from "next/navigation";
import { requireUser } from "./auth";
import { getCourse, getCourseContent } from "./catalog";
import { getCertificateFor, getCompletedLessonIds, getEnrollment, hasPassedQuiz } from "./learning";

/** Loads everything a /learn page needs, and bounces learners who aren't enrolled. */
export async function loadCourseForLearner(slug: string, returnTo: string) {
  const user = await requireUser(returnTo);
  const current = await getCourse(slug);
  if (!current) notFound();
  const enrollment = await getEnrollment(user.id, slug);
  if (!enrollment) redirect(`/courses/${slug}`);

  // Learners keep the version they enrolled in, even after the course is updated or archived.
  const course = await getCourseContent(slug, enrollment.course_version ?? current.version);
  if (!course) notFound();

  const [done, certificate, passedQuiz] = await Promise.all([
    getCompletedLessonIds(user.id, slug),
    getCertificateFor(user.id, slug),
    hasPassedQuiz(user.id, slug, course.version),
  ]);

  const lessons = course.lessons;
  const allDone = lessons.every((l) => done.has(l.id));

  return { user, course, lessons, done, allDone, certificate, passedQuiz };
}
