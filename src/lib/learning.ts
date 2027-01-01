// Read helpers for a learner's own data. These use the user's session, so Row Level
// Security guarantees a learner only ever sees their own rows.

import { createClient } from "./supabase/server";

export type Certificate = {
  id: string;
  course_slug: string;
  course_title: string | null;
  holder_name: string;
  license_number: string | null;
  profession: string | null;
  ceus: number;
  instructor_name: string | null;
  provider_name: string | null;
  provider_line: string | null;
  issued_at: string;
  revoked_at: string | null;
  revoke_reason: string | null;
};
export const CERT_COLUMNS =
  "id, course_slug, course_title, holder_name, license_number, profession, ceus, instructor_name, provider_name, provider_line, issued_at, revoked_at, revoke_reason";

export type Enrollment = { id: string; course_slug: string; course_version: number | null; created_at: string };

export async function getEnrollment(userId: string, slug: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("enrollments")
    .select("id, course_slug, course_version, created_at")
    .eq("user_id", userId)
    .eq("course_slug", slug)
    .eq("status", "paid")
    .maybeSingle();
  return data as Enrollment | null;
}

/** Slugs of every course this learner currently has access to. */
export async function getOwnedSlugs(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("enrollments").select("course_slug").eq("user_id", userId).eq("status", "paid");
  if (error) throw new Error(`Couldn't load your courses: ${error.message}`);
  return new Set((data ?? []).map((r: { course_slug: string }) => r.course_slug));
}

export async function getCompletedLessonIds(userId: string, slug: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("lesson_progress")
    .select("lesson_id")
    .eq("user_id", userId)
    .eq("course_slug", slug)
    .not("completed_at", "is", null);
  return new Set((data ?? []).map((r: { lesson_id: string }) => r.lesson_id));
}

/** The learner's active (not revoked) certificate for a course. */
export async function getCertificateFor(userId: string, slug: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("certificates")
    .select(CERT_COLUMNS)
    .eq("user_id", userId)
    .eq("course_slug", slug)
    .is("revoked_at", null)
    .maybeSingle();
  return data as Certificate | null;
}

/** Passing counts for one course version, so buying an updated course again means passing its quiz again. */
export async function hasPassedQuiz(userId: string, slug: string, version: number) {
  const supabase = await createClient();
  const { count } = await supabase
    .from("quiz_attempts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("course_slug", slug)
    .eq("course_version", version)
    .eq("passed", true);
  return (count ?? 0) > 0;
}

/** Dates on certificates and records use California time. */
export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "America/Los_Angeles" });
}
