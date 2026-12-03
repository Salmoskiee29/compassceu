import type { Metadata } from "next";
import Link from "next/link";
import { Empty, NotConnected, PageHeader, Pagination, StatusBadge, Table, Td, withParams } from "@/components/admin/AdminUi";
import { requireAdmin } from "@/lib/admin";
import { adminDb, pageFrom, PER_PAGE } from "@/lib/admin-data";
import { formatDate } from "@/lib/learning";

export const metadata: Metadata = { title: "Learners" };

type LearnerRow = {
  id: string;
  email: string | null;
  full_name: string;
  profession: string | null;
  license_number: string | null;
  role: string;
  created_at: string;
  email_confirmed: boolean;
  total: number;
};

export default async function AdminLearnersPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin("/admin/learners");
  const header = <PageHeader title="Learners" description="Everyone with an account, newest sign-ups first." />;

  const db = adminDb();
  if (!db) return <>{header}<NotConnected /></>;

  const page = pageFrom((await props.searchParams).page);

  // admin_list_learners is a security-definer function reachable only with the
  // secret key — it joins profiles with the email in auth.users. See schema.sql.
  const { data, error } = await db.rpc("admin_list_learners", {
    p_limit: PER_PAGE,
    p_offset: (page - 1) * PER_PAGE,
  });
  if (error) throw new Error(`Couldn't load learners: ${error.message}`);

  const learners = (data ?? []) as LearnerRow[];
  const total = Number(learners[0]?.total ?? 0);
  const lastPage = Math.max(1, Math.ceil(total / PER_PAGE));
  const first = (page - 1) * PER_PAGE + 1;

  // Course counts for the learners on this page.
  const counts = new Map<string, { paid: number; certs: number }>();
  if (learners.length) {
    const ids = learners.map((l) => l.id);
    const [enr, cer] = await Promise.all([
      db.from("enrollments").select("user_id").eq("status", "paid").in("user_id", ids),
      db.from("certificates").select("user_id").in("user_id", ids),
    ]);
    for (const r of (enr.data ?? []) as { user_id: string }[]) {
      const c = counts.get(r.user_id) ?? { paid: 0, certs: 0 };
      c.paid++;
      counts.set(r.user_id, c);
    }
    for (const r of (cer.data ?? []) as { user_id: string }[]) {
      const c = counts.get(r.user_id) ?? { paid: 0, certs: 0 };
      c.certs++;
      counts.set(r.user_id, c);
    }
  }

  return (
    <>
      <PageHeader
        title="Learners"
        description="Everyone with an account, newest sign-ups first."
        aside={total === 0 ? "No learners yet" : `${first}–${first + learners.length - 1} of ${total}`}
      />

      {learners.length === 0 ? (
        <Empty>
          {page > 1 ? (
            <Link href="/admin/learners" className="font-medium text-brand hover:underline">
              ← Back to the first page
            </Link>
          ) : (
            "No one has created an account yet."
          )}
        </Empty>
      ) : (
        <Table head={["Name", "Email", "Profession", "License no.", "Courses", "Certificates", "Signed up", "Confirmed"]}>
          {learners.map((l) => (
            <tr key={l.id}>
              <Td>
                <Link href={`/admin/learners/${l.id}`} className="font-medium hover:text-brand hover:underline">
                  {l.full_name || "—"}
                </Link>
                {l.role === "admin" && (
                  <span className="ml-2">
                    <StatusBadge status="admin" />
                  </span>
                )}
              </Td>
              <Td>{l.email ?? "—"}</Td>
              <Td>{l.profession ?? "—"}</Td>
              <Td className="font-mono">{l.license_number ?? "—"}</Td>
              <Td>{counts.get(l.id)?.paid ?? 0}</Td>
              <Td>{counts.get(l.id)?.certs ?? 0}</Td>
              <Td className="whitespace-nowrap">{formatDate(l.created_at)}</Td>
              <Td>
                {l.email_confirmed ? (
                  <span className="text-green-700 dark:text-green-400">✓</span>
                ) : (
                  <span className="text-muted">pending</span>
                )}
              </Td>
            </tr>
          ))}
        </Table>
      )}

      <Pagination page={page} lastPage={lastPage} href={(p) => withParams("/admin/learners", { page: p })} />
    </>
  );
}
