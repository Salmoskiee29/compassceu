import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { setRole } from "@/app/actions/admin";
import { NotConnected, PageHeader, StatusBadge, Table, Td } from "@/components/admin/AdminUi";
import { ConfirmSubmit } from "@/components/admin/ConfirmSubmit";
import { EnrollmentAction } from "@/components/admin/EnrollmentAction";
import { requireAdmin } from "@/lib/admin";
import {
  adminDb,
  formatCents,
  formatDateTime,
  getPeople,
  isUuid,
  type CertificateRow,
  type EnrollmentRow,
} from "@/lib/admin-data";
import { courseTitles, getAllCourses } from "@/lib/catalog";
import { formatDate } from "@/lib/learning";

export const metadata: Metadata = { title: "Learner" };

type Attempt = { id: string; course_slug: string; score: number; total: number; passed: boolean; created_at: string };

export default async function AdminLearnerPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  await requireAdmin(`/admin/learners/${id}`);
  if (!isUuid(id)) notFound();

  const db = adminDb();
  if (!db) return <><PageHeader title="Learner" /><NotConnected /></>;

  const person = (await getPeople([id])).get(id);
  if (!person) notFound();

  const [enrRes, progRes, attRes, certRes] = await Promise.all([
    db
      .from("enrollments")
      .select("id, user_id, course_slug, amount_cents, currency, payment_ref, status, created_at")
      .eq("user_id", id)
      .order("created_at", { ascending: false }),
    db.from("lesson_progress").select("course_slug, lesson_id").eq("user_id", id).not("completed_at", "is", null),
    db
      .from("quiz_attempts")
      .select("id, course_slug, score, total, passed, created_at")
      .eq("user_id", id)
      .order("created_at", { ascending: false }),
    db
      .from("certificates")
      .select("id, user_id, course_slug, course_title, holder_name, license_number, ceus, issued_at, revoked_at, revoke_reason")
      .eq("user_id", id)
      .order("issued_at", { ascending: false }),
  ]);
  const failed = [enrRes, progRes, attRes, certRes].find((r) => r.error);
  if (failed?.error) throw new Error(`Couldn't load this learner: ${failed.error.message}`);

  const enrollments = (enrRes.data ?? []) as EnrollmentRow[];
  const progress = (progRes.data ?? []) as { course_slug: string; lesson_id: string }[];
  const attempts = (attRes.data ?? []) as Attempt[];
  const certificates = (certRes.data ?? []) as CertificateRow[];
  const certBySlug = new Map(certificates.filter((c) => !c.revoked_at).map((c) => [c.course_slug, c]));
  const totalCeus = certificates.filter((c) => !c.revoked_at).reduce((s, c) => s + Number(c.ceus), 0);
  const spent = enrollments.filter((e) => e.status === "paid").reduce((s, e) => s + e.amount_cents, 0);

  const [allCourses, title] = await Promise.all([getAllCourses(), courseTitles()]);
  const isAdminRole = person.role === "admin";

  return (
    <>
      <Link href="/admin/learners" className="text-sm font-medium text-brand hover:underline">
        ← Learners
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy sm:text-3xl">
            {person.full_name || person.email || "Unnamed learner"}
            {isAdminRole && (
              <span className="ml-3 align-middle">
                <StatusBadge status="admin" />
              </span>
            )}
          </h1>
          <p className="mt-1 text-muted">{person.email ?? "No email"}</p>
        </div>
        <form action={setRole.bind(null, person.id, isAdminRole ? "learner" : "admin")}>
          <ConfirmSubmit
            tone={isAdminRole ? "danger" : "default"}
            confirmText={
              isAdminRole
                ? "Remove admin access for this person?"
                : "Give this person admin access? They'll be able to see every learner and refund enrollments."
            }
          >
            {isAdminRole ? "Remove admin" : "Make admin"}
          </ConfirmSubmit>
        </form>
      </div>

      <dl className="mt-6 grid gap-4 rounded-xl border border-line p-5 text-sm sm:grid-cols-3 lg:grid-cols-6">
        <Info label="Profession" value={person.profession ?? "—"} />
        <Info label="CA license no." value={person.license_number ?? "—"} mono />
        <Info label="Signed up" value={formatDate(person.created_at)} />
        <Info label="Courses" value={String(enrollments.filter((e) => e.status === "paid").length)} />
        <Info label="Contact hours" value={totalCeus.toLocaleString("en-US")} />
        <Info label="Total spent" value={formatCents(spent)} />
      </dl>

      <h2 className="mt-10 font-display text-lg font-bold text-navy">Courses</h2>
      {enrollments.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Not enrolled in any course.</p>
      ) : (
        <Table head={["Course", "Enrolled", "Paid", "Progress", "Best quiz", "Certificate", "Status", ""]}>
          {enrollments.map((e) => {
            const lessons = allCourses.find((c) => c.slug === e.course_slug)?.modules ?? [];
            const done = progress.filter((p) => p.course_slug === e.course_slug).length;
            const best = attempts
              .filter((a) => a.course_slug === e.course_slug)
              .reduce<number | null>((m, a) => Math.max(m ?? 0, Math.round((a.score / a.total) * 100)), null);
            const cert = certBySlug.get(e.course_slug);
            return (
              <tr key={e.id}>
                <Td>{title(e.course_slug)}</Td>
                <Td className="whitespace-nowrap">{formatDate(e.created_at)}</Td>
                <Td>{formatCents(e.amount_cents)}</Td>
                <Td className="whitespace-nowrap">
                  {lessons.length ? `${Math.min(done, lessons.length)} / ${lessons.length} lessons` : "—"}
                </Td>
                <Td>{best === null ? "—" : `${best}%`}</Td>
                <Td className="font-mono text-xs">{cert?.id ?? "—"}</Td>
                <Td>
                  <StatusBadge status={e.status} />
                </Td>
                <Td>
                  <EnrollmentAction id={e.id} status={e.status} paymentRef={e.payment_ref} amount={e.amount_cents} />
                </Td>
              </tr>
            );
          })}
        </Table>
      )}

      <h2 className="mt-10 font-display text-lg font-bold text-navy">Quiz attempts</h2>
      {attempts.length === 0 ? (
        <p className="mt-3 text-sm text-muted">No quiz attempts yet.</p>
      ) : (
        <Table head={["Date", "Course", "Score", "Result"]}>
          {attempts.slice(0, 20).map((a) => (
            <tr key={a.id}>
              <Td className="whitespace-nowrap">{formatDateTime(a.created_at)}</Td>
              <Td>{title(a.course_slug)}</Td>
              <Td>
                {a.score} / {a.total} ({Math.round((a.score / a.total) * 100)}%)
              </Td>
              <Td>
                <StatusBadge status={a.passed ? "passed" : "failed"} />
              </Td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}

function Info({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className={`mt-0.5 font-semibold ${mono ? "font-mono" : ""}`}>{value}</dd>
    </div>
  );
}
