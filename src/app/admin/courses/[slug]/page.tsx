import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteDraftCourse, setCourseArchived } from "@/app/actions/admin";
import { NotConnected, PageHeader, StatusBadge } from "@/components/admin/AdminUi";
import { ConfirmSubmit } from "@/components/admin/ConfirmSubmit";
import { CourseEditor } from "@/components/admin/CourseEditor";
import { requireAdmin } from "@/lib/admin";
import { adminDb } from "@/lib/admin-data";
import { parseDraft } from "@/lib/course-draft";

export const metadata: Metadata = { title: "Edit course" };

export default async function EditCoursePage(props: PageProps<"/admin/courses/[slug]">) {
  const { slug } = await props.params;
  await requireAdmin(`/admin/courses/${slug}`);
  const db = adminDb();
  if (!db) return <><PageHeader title="Edit course" /><NotConnected /></>;

  const [course, people] = await Promise.all([
    db.from("courses").select("slug, code, status, current_version, draft, updated_at").eq("slug", slug).maybeSingle(),
    db.from("instructors").select("id, name, credentials").order("name"),
  ]);
  if (course.error) throw new Error(course.error.message);
  if (people.error) throw new Error(people.error.message);
  const c = course.data;
  if (!c) notFound();
  const draft = parseDraft(c.draft);

  return (
    <>
      <Link href="/admin/courses" className="text-sm font-medium text-brand hover:underline">
        ← Courses
      </Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-navy">
          {draft.title || slug} <StatusBadge status={c.status} />
        </h1>
        <div className="flex items-center gap-2">
          {c.status === "published" && (
            <Link href={`/courses/${slug}`} className="text-sm font-medium text-brand hover:underline">
              View page
            </Link>
          )}
          {c.current_version ? (
            <form action={setCourseArchived.bind(null, slug, c.status !== "archived")}>
              <ConfirmSubmit
                confirmText={
                  c.status === "archived"
                    ? "Put this course back on sale?"
                    : "Take this course off sale? Learners who already have it keep their access."
                }
              >
                {c.status === "archived" ? "Put back on sale" : "Take off sale"}
              </ConfirmSubmit>
            </form>
          ) : (
            <form action={deleteDraftCourse.bind(null, slug)}>
              <ConfirmSubmit tone="danger" confirmText="Delete this draft? This can't be undone.">
                Delete draft
              </ConfirmSubmit>
            </form>
          )}
        </div>
      </div>
      <CourseEditor
        slug={slug}
        code={c.code}
        initial={draft}
        updatedAt={c.updated_at}
        version={c.current_version}
        instructors={(people.data ?? []) as { id: string; name: string; credentials: string }[]}
      />
    </>
  );
}
