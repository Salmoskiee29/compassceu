"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { issueCertificate } from "@/lib/certificates";
import { loadCourseForLearner } from "@/lib/course-access";
import { requiredCorrect } from "@/lib/courses";
import { sendCertificate } from "@/lib/email";
import { evaluationQuestions } from "@/lib/evaluation";
import { siteOrigin } from "@/lib/site-url";
import { createAdminClient } from "@/lib/supabase/admin";

export type LessonState = { error: string } | undefined;

export async function completeLesson(slug: string, lessonId: string): Promise<LessonState> {
  const { user, lessons, done } = await loadCourseForLearner(slug, `/learn/${slug}/${lessonId}`);
  const index = lessons.findIndex((l) => l.id === lessonId);
  if (index < 0) return { error: "Lesson not found." };
  const lesson = lessons[index];

  if (!done.has(lessonId)) {
    if (lessons.slice(0, index).some((l) => !done.has(l.id))) {
      return { error: "Finish the earlier lessons first." };
    }
    const db = createAdminClient();
    const { data: seconds, error } = await db.rpc("touch_lesson", {
      p_user: user.id,
      p_slug: slug,
      p_lesson: lessonId,
      p_open: false,
    });
    if (error) throw new Error(`Couldn't save progress: ${error.message}`);
    const missing = Math.ceil(lesson.minMinutes * 60 - Number(seconds));
    if (missing > 0) {
      return { error: `Please spend about ${Math.ceil(missing / 60)} more minute${missing > 60 ? "s" : ""} on this lesson.` };
    }
    const saved = await db
      .from("lesson_progress")
      .update({ completed_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .eq("course_slug", slug)
      .eq("lesson_id", lessonId)
      .is("completed_at", null);
    if (saved.error) throw new Error(`Couldn't save progress: ${saved.error.message}`);
  }

  const next = lessons[index + 1];
  redirect(next ? `/learn/${slug}/${next.id}` : `/learn/${slug}/quiz`);
}

export type QuizState =
  | {
      score: number;
      total: number;
      passed: boolean;
      error?: string;
      /** Question ids answered incorrectly (no correct answers are revealed). */
      missed?: string[];
    }
  | undefined;

export async function submitQuiz(slug: string, _prev: QuizState, formData: FormData): Promise<QuizState> {
  const { user, course, allDone } = await loadCourseForLearner(slug, `/learn/${slug}/quiz`);
  const quiz = course.quiz;
  const total = quiz.length;

  if (!allDone) return { score: 0, total, passed: false, error: "Finish every lesson before taking the assessment." };
  if (total === 0) return { score: 0, total, passed: false, error: "This course has no assessment yet. Please contact support." };
  if (quiz.some((q) => formData.get(q.id) === null)) {
    return { score: 0, total, passed: false, error: "Please answer every question." };
  }

  const missed = quiz.filter((q) => String(formData.get(q.id)) !== String(q.answer)).map((q) => q.id);
  const score = total - missed.length;
  const passed = score >= requiredCorrect(total, course.passPercent);

  const { error } = await createAdminClient()
    .from("quiz_attempts")
    .insert({ user_id: user.id, course_slug: slug, course_version: course.version, score, total, passed });
  if (error) throw new Error(`Couldn't save your result: ${error.message}`);

  return { score, total, passed, missed: passed ? undefined : missed };
}

export type EvaluationState = { error: string } | undefined;

export async function submitEvaluation(slug: string, _prev: EvaluationState, formData: FormData): Promise<EvaluationState> {
  const { user, course, allDone, certificate, passedQuiz } = await loadCourseForLearner(slug, `/learn/${slug}/evaluation`);
  if (certificate) redirect(`/certificates/${certificate.id}`);
  if (!allDone || !passedQuiz) redirect(`/learn/${slug}/quiz`);

  const ratings: Record<string, number> = {};
  for (const q of evaluationQuestions) {
    const n = Number(formData.get(q.id));
    if (!Number.isInteger(n) || n < 1 || n > 5) return { error: "Please rate every item." };
    ratings[q.id] = n;
  }
  const minutes = Math.round(Number(formData.get("minutes")));
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 6000) return { error: "Enter how many minutes the course took you." };

  const profile = await getProfile();
  if (!profile) return { error: "Please sign in again." };
  if (!profile.full_name) return { error: "Add your full name in Account first. It's printed on your certificate." };

  const { error } = await createAdminClient().from("evaluations").upsert(
    {
      user_id: user.id,
      course_slug: slug,
      course_version: course.version,
      ratings,
      minutes_spent: minutes,
      comments: String(formData.get("comments") ?? "").trim().slice(0, 2000),
    },
    { onConflict: "user_id,course_slug" },
  );
  if (error) throw new Error(`Couldn't save your evaluation: ${error.message}`);

  const result = await issueCertificate(profile, course);
  if ("error" in result) return result;
  if (result.isNew) {
    const origin = await siteOrigin();
    after(() => sendCertificate(profile.email, profile.full_name, course.title, result.id, origin));
  }
  redirect(`/certificates/${result.id}?new=1`);
}
