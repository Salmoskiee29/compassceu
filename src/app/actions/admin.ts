"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, type Role } from "@/lib/admin";
import { isUuid } from "@/lib/admin-data";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Mark an enrollment refunded (removes course access) or restore it.
 * Status only — the mock checkout takes no money, so nothing is sent back.
 * Hook a real refund in here once Stripe is wired up.
 */
export async function setEnrollmentStatus(id: string, status: "paid" | "refunded") {
  await requireAdmin("/admin/enrollments");
  if (!isUuid(id)) throw new Error("Invalid enrollment id.");
  if (status !== "paid" && status !== "refunded") throw new Error("Invalid status.");

  const { error } = await createAdminClient().from("enrollments").update({ status }).eq("id", id);
  if (error) throw new Error(`Couldn't update the enrollment: ${error.message}`);

  revalidatePath("/admin", "layout");
}

export async function setRole(userId: string, role: Role) {
  await requireAdmin("/admin/learners");
  if (!isUuid(userId)) throw new Error("Invalid user id.");
  if (role !== "learner" && role !== "admin") throw new Error("Invalid role.");

  const { error } = await createAdminClient().from("profiles").update({ role }).eq("id", userId);
  if (error) throw new Error(`Couldn't change the role: ${error.message}`);

  revalidatePath("/admin", "layout");
}
