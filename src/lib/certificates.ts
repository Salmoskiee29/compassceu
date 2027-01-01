// Issues certificates. Server only, called after the quiz and evaluation are done.
import "server-only";
import { randomInt } from "node:crypto";
import type { Profile } from "./auth";
import { countsFor, type CourseContent } from "./courses";
import { getSettings, providerStatement } from "./settings";
import { createAdminClient } from "./supabase/admin";

// Unambiguous characters only (no 0/O, 1/I/L) so IDs are easy to read off a certificate.
const ID_CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const randomCode = (length: number) => Array.from({ length }, () => ID_CHARS[randomInt(ID_CHARS.length)]).join("");

export async function issueCertificate(profile: Profile, course: CourseContent): Promise<{ id: string; isNew: boolean } | { error: string }> {
  const db = createAdminClient();
  const active = () =>
    db.from("certificates").select("id").eq("user_id", profile.id).eq("course_slug", course.slug).is("revoked_at", null).maybeSingle();

  const existing = await active();
  if (existing.data) return { id: existing.data.id as string, isNew: false };

  // A certificate revoked by an admin can't be re-earned without support.
  const blocked = await db
    .from("certificates")
    .select("id")
    .eq("user_id", profile.id)
    .eq("course_slug", course.slug)
    .eq("revoke_kind", "admin")
    .limit(1);
  if (blocked.error) throw new Error(`Couldn't check certificates: ${blocked.error.message}`);
  if (blocked.data.length) return { error: "Your earlier certificate for this course was revoked. Please contact support." };

  const s = await getSettings();
  const profession = profile.profession && countsFor(course, profile.profession) ? profile.profession : course.category;
  const year = new Date().getFullYear();

  for (let attempt = 0; attempt < 5; attempt++) {
    const id = `CCEU-${year}-${randomCode(6)}`;
    const { error } = await db.from("certificates").insert({
      id,
      user_id: profile.id,
      course_slug: course.slug,
      course_title: course.title,
      course_version: course.version,
      holder_name: profile.full_name || profile.email,
      license_number: profile.license_number,
      profession,
      ceus: course.units,
      instructor_name: [course.instructor, course.instructorCredentials].filter(Boolean).join(", "),
      provider_name: s.providerName,
      provider_line: providerStatement(s, profession, course.units),
    });
    if (!error) return { id, isNew: true };
    if (error.code !== "23505") throw new Error(`Couldn't issue certificate: ${error.message}`);

    // Unique violation: either an ID collision (retry) or a parallel request won (return that one).
    const raced = await active();
    if (raced.data) return { id: raced.data.id as string, isNew: false };
  }
  throw new Error("Couldn't generate a unique certificate ID.");
}
