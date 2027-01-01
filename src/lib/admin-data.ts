// Server-only data helpers for the admin area. Everything here uses the secret
// key (bypasses RLS), so only call it from /admin pages and admin Server Actions,
// after requireAdmin(). Never import from a Client Component.

import "server-only";
import { cache } from "react";
import { formatPrice } from "./courses";
import { createAdminClient, hasAdminDb } from "./supabase/admin";

export type EnrollmentRow = {
  id: string;
  user_id: string;
  course_slug: string;
  amount_cents: number;
  currency: string;
  payment_ref: string | null;
  status: "paid" | "refunded";
  created_at: string;
};

export type CertificateRow = {
  id: string;
  user_id: string;
  course_slug: string;
  course_title: string | null;
  holder_name: string;
  license_number: string | null;
  ceus: number;
  issued_at: string;
  revoked_at: string | null;
  revoke_reason: string | null;
};

export type Person = {
  id: string;
  email: string | null;
  full_name: string;
  profession: string | null;
  license_number: string | null;
  role: string;
  created_at: string;
};

export const PER_PAGE = 50;

/** Secret-key client, or null when Supabase isn't set up yet (pages show a notice). */
export function adminDb() {
  return hasAdminDb() ? createAdminClient() : null;
}

/** Every auth user's email, keyed by user id. Cached per request. */
const getEmails = cache(async () => {
  const map = new Map<string, string>();
  const db = adminDb();
  if (!db) return map;
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) break;
    for (const u of data.users) map.set(u.id, u.email ?? "");
    if (data.users.length < 1000) break;
  }
  return map;
});

/** Profiles (with email) for the given user ids. */
export async function getPeople(ids: string[]) {
  const map = new Map<string, Person>();
  const db = adminDb();
  const unique = [...new Set(ids)];
  if (!db || unique.length === 0) return map;

  const [{ data, error }, emails] = await Promise.all([
    db
      .from("profiles")
      .select("id, full_name, profession, license_number, role, created_at")
      .in("id", unique),
    getEmails(),
  ]);
  if (error) throw new Error(`Couldn't load learners: ${error.message}`);

  for (const p of (data ?? []) as Omit<Person, "email">[]) {
    map.set(p.id, { ...p, email: emails.get(p.id) ?? null });
  }
  return map;
}

export function formatCents(cents: number) {
  return formatPrice(cents / 100);
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Los_Angeles" });
}

/** First value of a search param. */
export function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export function pageFrom(v: string | string[] | undefined) {
  return Math.max(1, Math.floor(Number(one(v))) || 1);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

/** One CSV cell. Values that a spreadsheet would run as a formula are neutralized. */
export function csvCell(v: unknown) {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
