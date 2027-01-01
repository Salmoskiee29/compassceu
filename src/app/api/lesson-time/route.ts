import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

// The open lesson page calls this every 30 seconds while the tab is visible.
// The database counts real elapsed time, so extra calls don't add extra minutes.
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Signed out" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { slug?: unknown; lesson?: unknown } | null;
  if (typeof body?.slug !== "string" || typeof body.lesson !== "string") {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }

  const db = createAdminClient();
  // Only lessons the learner has already opened (the lesson page checks enrollment).
  const { count } = await db
    .from("lesson_progress")
    .select("lesson_id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("course_slug", body.slug)
    .eq("lesson_id", body.lesson);
  if (!count) return Response.json({ error: "Not started" }, { status: 404 });

  const { data, error } = await db.rpc("touch_lesson", { p_user: user.id, p_slug: body.slug, p_lesson: body.lesson, p_open: false });
  if (error) return Response.json({ error: "Try again" }, { status: 500 });
  return Response.json({ seconds: data });
}
