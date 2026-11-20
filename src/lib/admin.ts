// Admin access checks.
//
// Roles live in `profiles.role` and are read with the secret key, so Row Level
// Security can never hide an admin's own role from this check. Learners can't
// promote themselves: the `authenticated` database role only holds UPDATE
// privileges on full_name / profession / license_number (see supabase/schema.sql).

import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { getCurrentUser } from "./auth";
import { createAdminClient } from "./supabase/admin";

export type Role = "learner" | "admin";

/** The signed-in user's role, or null when signed out. Cached per request. */
export const getRole = cache(async (): Promise<Role | null> => {
  const user = await getCurrentUser();
  if (!user) return null;

  const admin = createAdminClient();
  const { data } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
  return data?.role === "admin" ? "admin" : "learner";
});

export async function isAdmin() {
  return (await getRole()) === "admin";
}

/**
 * Use at the top of every /admin page and Server Action.
 *
 * Signed out → /sign-in and back here afterwards. Signed in but not an admin →
 * 404, so the admin area never announces itself to a learner guessing URLs.
 */
export async function requireAdmin(returnTo: string) {
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
  if (!(await isAdmin())) notFound();
  return user;
}
