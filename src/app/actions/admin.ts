"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, type Role } from "@/lib/admin";
import { isUuid } from "@/lib/admin-data";
import { emptyDraft, parseDraft, publishProblems, SAMPLE_MARKER, type CourseDraft } from "@/lib/course-draft";
import { categories } from "@/lib/courses";
import { paymentMode, stripe } from "@/lib/payments";
import { defaultSettings, getSettings, type Settings } from "@/lib/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { supabaseUrl } from "@/lib/supabase/env";
import { isEmail } from "@/lib/validation";

export type AdminResult = { ok?: string; error?: string; updatedAt?: string; problems?: string[] } | undefined;

const refresh = () => revalidatePath("/", "layout");
const text = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const isPrice = (n: number) => Number.isFinite(n) && n >= 0 && n <= 10000;

// ---------------------------------------------------------------------------
// Learners, enrollments, certificates
// ---------------------------------------------------------------------------

/** Refunds a course (through Stripe when a card paid for it) or gives access back. */
export async function setEnrollmentStatus(id: string, status: "paid" | "refunded") {
  await requireAdmin("/admin/enrollments");
  if (!isUuid(id)) throw new Error("Invalid enrollment id.");
  const db = createAdminClient();

  if (status === "refunded") {
    const { data: e, error } = await db
      .from("enrollments")
      .select("id, status, amount_cents, payment_ref, order_id")
      .eq("id", id)
      .single();
    if (error) throw new Error(`Couldn't load the enrollment: ${error.message}`);
    if (e.status === "paid" && e.amount_cents > 0 && e.payment_ref?.startsWith("pi_")) {
      if (paymentMode() !== "stripe") throw new Error("Stripe isn't connected, so this card payment can't be refunded from here.");
      // The idempotency key makes a double click refund only once.
      await stripe().refunds.create(
        { payment_intent: e.payment_ref, amount: e.amount_cents, metadata: { enrollment_id: e.id } },
        { idempotencyKey: `refund-${e.id}-${e.order_id}` },
      );
    }
    const done = await db.rpc("refund_enrollment", { p_id: id });
    if (done.error) throw new Error(`Couldn't update the enrollment: ${done.error.message}`);
  } else if (status === "paid") {
    const { error } = await db.rpc("restore_enrollment", { p_id: id });
    if (error) throw new Error(`Couldn't update the enrollment: ${error.message}`);
  } else {
    throw new Error("Invalid status.");
  }
  refresh();
}

export async function setRole(userId: string, role: Role) {
  const admin = await requireAdmin("/admin/learners");
  if (!isUuid(userId)) throw new Error("Invalid user id.");
  if (role !== "learner" && role !== "admin") throw new Error("Invalid role.");
  if (admin?.id === userId && role !== "admin") throw new Error("You can't remove your own admin access. Ask another admin.");

  const { error } = await createAdminClient().from("profiles").update({ role }).eq("id", userId);
  if (error) throw new Error(`Couldn't change the role: ${error.message}`);
  refresh();
}

export async function revokeCertificate(id: string, formData: FormData) {
  await requireAdmin("/admin/certificates");
  const reason = text(formData, "reason");
  if (!reason) throw new Error("A reason is required.");
  const { error } = await createAdminClient()
    .from("certificates")
    .update({ revoked_at: new Date().toISOString(), revoke_kind: "admin", revoke_reason: reason })
    .eq("id", id)
    .is("revoked_at", null);
  if (error) throw new Error(`Couldn't revoke the certificate: ${error.message}`);
  refresh();
}

export async function setMessageStatus(id: string, status: "new" | "done") {
  await requireAdmin("/admin/messages");
  if (!isUuid(id) || !["new", "done"].includes(status)) throw new Error("Invalid message.");
  const { error } = await createAdminClient().from("contact_messages").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function clearOrderReview(id: string) {
  await requireAdmin("/admin/orders");
  if (!isUuid(id)) throw new Error("Invalid order.");
  const { error } = await createAdminClient().from("orders").update({ needs_review: null }).eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

// ---------------------------------------------------------------------------
// Courses
// ---------------------------------------------------------------------------

export async function createCourse(_prev: AdminResult, formData: FormData): Promise<AdminResult> {
  await requireAdmin("/admin/courses");
  const title = text(formData, "title", 200);
  const code = text(formData, "code", 20);
  const slug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/['’\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
  if (!title || !code) return { error: "Enter a title and a course number." };
  if (!SLUG.test(slug)) return { error: "The title needs at least one letter or number." };

  const { error } = await createAdminClient().from("courses").insert({ slug, code, draft: emptyDraft(title) });
  if (error?.code === "23505") return { error: "A course with this title or number already exists." };
  if (error) return { error: error.message };
  redirect(`/admin/courses/${slug}`);
}

/** Saves the draft. Learners see nothing until it's published. */
export async function saveCourse(slug: string, code: string, draft: unknown, expected: string): Promise<AdminResult> {
  await requireAdmin(`/admin/courses/${slug}`);
  const cleanCode = String(code).trim().slice(0, 20);
  if (!cleanCode) return { error: "Enter a course number." };
  const updatedAt = new Date().toISOString();
  const { data, error } = await createAdminClient()
    .from("courses")
    .update({ code: cleanCode, draft: parseDraft(draft), updated_at: updatedAt })
    .eq("slug", slug)
    .eq("updated_at", expected)
    .select("updated_at");
  if (error?.code === "23505") return { error: "Another course already uses this number." };
  if (error) return { error: error.message };
  if (!data.length) return { error: "Someone else saved this course after you opened it. Copy your changes, then reload the page." };
  return { ok: "Saved", updatedAt: data[0].updated_at };
}

/** Publishes the saved draft as a new permanent version. */
export async function publishCourse(slug: string): Promise<AdminResult> {
  await requireAdmin(`/admin/courses/${slug}`);
  const db = createAdminClient();
  const { data: row, error } = await db.from("courses").select("code, draft, updated_at").eq("slug", slug).single();
  if (error) return { error: error.message };
  const draft: CourseDraft = parseDraft(row.draft);
  const { data: person } = isUuid(draft.instructorId)
    ? await db.from("instructors").select("name, credentials, bio").eq("id", draft.instructorId).maybeSingle()
    : { data: null };
  const problems = publishProblems(draft, Boolean(person));
  if (problems.length || !person) return { error: "Fix these first:", problems };

  const data = { ...draft, code: row.code, instructor: person.name, instructorCredentials: person.credentials, instructorBio: person.bio };
  const done = await db.rpc("publish_course", { p_slug: slug, p_data: data, p_expected: row.updated_at });
  if (done.error) return { error: done.error.message };
  const { data: after } = await db.from("courses").select("updated_at").eq("slug", slug).single();
  refresh();
  return { ok: `Published as version ${done.data}`, updatedAt: after?.updated_at };
}

/** Takes a course off sale (enrolled learners keep access) or puts it back. */
export async function setCourseArchived(slug: string, archived: boolean) {
  await requireAdmin(`/admin/courses/${slug}`);
  const { error } = await createAdminClient()
    .from("courses")
    .update({ status: archived ? "archived" : "published" })
    .eq("slug", slug)
    .not("current_version", "is", null);
  if (error) throw new Error(error.message);
  refresh();
}

/** Only a course that was never published can be deleted. */
export async function deleteDraftCourse(slug: string) {
  await requireAdmin(`/admin/courses/${slug}`);
  const { error } = await createAdminClient().from("courses").delete().eq("slug", slug).is("current_version", null);
  if (error) throw new Error(error.message);
  refresh();
  redirect("/admin/courses");
}

/** Loads the sample catalog as unpublished drafts, as a starting point. */
export async function importSampleCourses() {
  await requireAdmin("/admin/courses");
  const { sampleCourses, sampleQuizzes, sampleBundles } = await import("@/lib/sample-data");
  const db = createAdminClient();
  const courses = sampleCourses.map((c) => ({
    slug: c.slug,
    code: c.code,
    draft: parseDraft({
      ...emptyDraft(),
      ...c,
      lessons: c.modules.map((title, i) => ({
        id: `lesson-${i + 1}`,
        title,
        body: `${SAMPLE_MARKER} Replace this with the real lesson text.`,
        minMinutes: 0,
      })),
      quiz: sampleQuizzes[c.slug] ?? [],
    }),
  }));
  const a = await db.from("courses").upsert(courses, { onConflict: "slug", ignoreDuplicates: true });
  if (a.error) throw new Error(a.error.message);
  const bundles = sampleBundles.map((b) => ({
    slug: b.slug,
    title: b.title,
    kind: b.kind,
    professions: b.professions,
    ends_on: b.endsOn,
    course_slugs: b.courseSlugs,
    price: b.price,
    blurb: b.blurb ?? "",
    active: false,
  }));
  const b = await db.from("bundles").upsert(bundles, { onConflict: "slug", ignoreDuplicates: true });
  if (b.error) throw new Error(b.error.message);
  refresh();
}

const MEDIA: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
  "video/mp4": "mp4",
};

/** One-time upload address, so files go straight from the browser to storage. */
export async function createUpload(type: string): Promise<{ uploadUrl: string; publicUrl: string } | { error: string }> {
  await requireAdmin("/admin/courses");
  const ext = MEDIA[type];
  if (!ext) return { error: "Use a PNG, JPG, WebP, GIF, PDF or MP4 file." };
  const path = `${randomUUID()}.${ext}`;
  const { data, error } = await createAdminClient().storage.from("course-media").createSignedUploadUrl(path);
  if (error) return { error: `Couldn't start the upload: ${error.message}` };
  return { uploadUrl: data.signedUrl, publicUrl: `${supabaseUrl}/storage/v1/object/public/course-media/${path}` };
}

// ---------------------------------------------------------------------------
// Instructors, offers, settings
// ---------------------------------------------------------------------------

export async function saveInstructor(_prev: AdminResult, f: FormData): Promise<AdminResult> {
  await requireAdmin("/admin/instructors");
  const id = text(f, "id");
  const expires = text(f, "license_expires");
  const row = {
    name: text(f, "name", 120),
    credentials: text(f, "credentials", 120),
    license_type: text(f, "license_type", 60),
    license_number: text(f, "license_number", 40),
    license_expires: isDate(expires) ? expires : null,
    bio: text(f, "bio", 3000),
    qualifications: text(f, "qualifications", 10000),
  };
  if (!row.name) return { error: "Enter the instructor's name." };
  const db = createAdminClient();
  const { error } = isUuid(id) ? await db.from("instructors").update(row).eq("id", id) : await db.from("instructors").insert(row);
  if (error) return { error: error.message };
  refresh();
  return { ok: isUuid(id) ? "Saved. Publish a course again to update the name shown on it." : "Instructor added." };
}

export async function saveBundle(_prev: AdminResult, f: FormData): Promise<AdminResult> {
  await requireAdmin("/admin/offers");
  const isNew = f.get("new") === "1";
  const row = {
    slug: text(f, "slug", 80).toLowerCase(),
    title: text(f, "title", 120),
    kind: f.get("kind") === "specialty" ? "specialty" : "state",
    professions: categories.filter((c) => f.getAll("professions").includes(c)),
    ends_on: text(f, "ends_on"),
    course_slugs: f.getAll("course_slugs").map(String).filter((s) => SLUG.test(s)),
    price: text(f, "price") === "" ? NaN : Number(f.get("price")),
    blurb: text(f, "blurb"),
    active: f.get("active") === "on",
  };
  if (!SLUG.test(row.slug)) return { error: "The ID can only use lowercase letters, numbers and dashes." };
  if (!row.title) return { error: "Enter a title." };
  if (!isDate(row.ends_on)) return { error: "Choose an end date." };
  if (!isPrice(row.price)) return { error: "Enter a price." };
  if (!row.professions.length) return { error: "Choose at least one profession." };
  if (row.course_slugs.length < 2) return { error: "Choose at least 2 courses." };

  const db = createAdminClient();
  const { error } = isNew ? await db.from("bundles").insert(row) : await db.from("bundles").update(row).eq("slug", row.slug);
  if (error?.code === "23505") return { error: "An offer with this ID already exists." };
  if (error) return { error: error.message };
  refresh();
  return { ok: "Saved." };
}

async function writeSettings(patch: Partial<Settings>): Promise<AdminResult> {
  const data = { ...defaultSettings, ...(await getSettings()), ...patch };
  const { error } = await createAdminClient().from("site_settings").upsert({ id: true, data, updated_at: new Date().toISOString() });
  if (error) return { error: error.message };
  refresh();
  return { ok: "Saved." };
}

export async function saveSettings(_prev: AdminResult, f: FormData): Promise<AdminResult> {
  await requireAdmin("/admin/settings");
  const supportEmail = text(f, "supportEmail");
  if (supportEmail && !isEmail(supportEmail)) return { error: "The support email doesn't look right." };
  const providerName = text(f, "providerName", 120);
  if (!providerName) return { error: "Enter the provider name." };
  return writeSettings({
    providerName,
    brnNumber: text(f, "brnNumber", 30),
    bvnptNumber: text(f, "bvnptNumber", 30),
    nacNumber: text(f, "nacNumber", 30),
    supportEmail,
    supportHours: text(f, "supportHours", 100),
    address: text(f, "address", 200),
    legalApproved: f.get("legalApproved") === "on",
  });
}

export async function saveOfferSettings(_prev: AdminResult, f: FormData): Promise<AdminResult> {
  await requireAdmin("/admin/offers");
  const price = text(f, "membershipPrice") === "" ? NaN : Number(f.get("membershipPrice"));
  const endsOn = text(f, "membershipEndsOn");
  if (!isPrice(price) || price === 0) return { error: "Enter the All Access price." };
  if (!isDate(endsOn)) return { error: "Choose the All Access end date." };
  return writeSettings({
    membershipEnabled: f.get("membershipEnabled") === "on",
    membershipPrice: Math.round(price * 100) / 100,
    membershipEndsOn: endsOn,
    dealEnabled: f.get("dealEnabled") === "on",
  });
}
