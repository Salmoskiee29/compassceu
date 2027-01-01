// Course catalog and content, read from Supabase with the secret key.
import "server-only";
import { cache } from "react";
import type { Course, CourseContent, Lesson, PublicQuizQuestion } from "./courses";
import { createAdminClient, hasAdminDb } from "./supabase/admin";
import { isSupabaseConfigured } from "./supabase/env";

/** `npm run dev` without Supabase shows the sample catalog. Never in production. */
export const isDemo = !isSupabaseConfigured && process.env.NODE_ENV !== "production";

type Row = { slug: string; status: Course["status"]; version: number; info: Record<string, unknown>; modules: string[] };

function toCourse(r: Row): Course {
  return { ...(r.info as unknown as Course), slug: r.slug, status: r.status, version: r.version, modules: r.modules ?? [] };
}

/** Every course that has ever been published, archived ones included. */
export const getAllCourses = cache(async (): Promise<Course[]> => {
  if (isDemo) {
    const { sampleCourses } = await import("./sample-data");
    return sampleCourses.map((c) => ({ ...c, version: 1, status: "published" as const }));
  }
  if (!hasAdminDb()) return [];
  const { data, error } = await createAdminClient().from("course_catalog").select("slug, status, version, info, modules").order("slug");
  if (error) {
    // Most likely supabase/schema.sql hasn't been run yet.
    console.error("[catalog]", error.message);
    return [];
  }
  return (data as Row[]).map(toCourse);
});

/** Courses on sale. */
export const getCatalog = cache(async () => (await getAllCourses()).filter((c) => c.status === "published"));

export async function getCourse(slug: string) {
  return (await getAllCourses()).find((c) => c.slug === slug);
}

export async function getPublishedCourse(slug: string) {
  return (await getCatalog()).find((c) => c.slug === slug);
}

/** Title lookup for lists that may include archived courses. */
export async function courseTitles() {
  const map = new Map((await getAllCourses()).map((c) => [c.slug, c.title]));
  return (slug: string) => map.get(slug) ?? slug;
}

/** Lessons and quiz for one version. Contains quiz answers: never pass it to a Client Component. */
export const getCourseContent = cache(async (slug: string, version: number): Promise<CourseContent | null> => {
  const { data, error } = await createAdminClient()
    .from("course_versions")
    .select("version, data")
    .eq("course_slug", slug)
    .eq("version", version)
    .maybeSingle();
  if (error) throw new Error(`Couldn't load the course: ${error.message}`);
  if (!data) return null;
  const d = data.data as CourseContent;
  return { ...d, slug, version, status: "published", modules: d.lessons.map((l: Lesson) => l.title) };
});

/** Quiz questions without the answers, safe to pass to a Client Component. */
export function publicQuiz(c: CourseContent): PublicQuizQuestion[] {
  return c.quiz.map(({ id, prompt, options }) => ({ id, prompt, options }));
}
