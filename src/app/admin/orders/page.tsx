import type { Metadata } from "next";
import Link from "next/link";
import { clearOrderReview } from "@/app/actions/admin";
import { Empty, NotConnected, PageHeader, Pagination, StatusBadge, Table, Td, withParams } from "@/components/admin/AdminUi";
import { ConfirmSubmit } from "@/components/admin/ConfirmSubmit";
import { requireAdmin } from "@/lib/admin";
import { adminDb, formatCents, formatDateTime, getPeople, pageFrom, PER_PAGE } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Orders" };

type Row = {
  id: string;
  user_id: string;
  items: { title: string; cents: number }[];
  amount_cents: number;
  refunded_cents: number;
  provider: string;
  provider_payment: string | null;
  status: string;
  needs_review: string | null;
  created_at: string;
};

export default async function OrdersPage(props: PageProps<"/admin/orders">) {
  await requireAdmin("/admin/orders");
  const db = adminDb();
  if (!db) return <><PageHeader title="Orders" /><NotConnected /></>;
  const page = pageFrom((await props.searchParams).page);
  const { data, count, error } = await db
    .from("orders")
    .select("id, user_id, items, amount_cents, refunded_cents, provider, provider_payment, status, needs_review, created_at", { count: "exact" })
    .in("status", ["paid", "refunded"])
    .order("created_at", { ascending: false })
    .range((page - 1) * PER_PAGE, page * PER_PAGE - 1);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Row[];
  const people = await getPeople(rows.map((r) => r.user_id));

  return (
    <>
      <PageHeader title="Orders" description="Completed checkouts. To refund one course, use Enrollments." aside={`${count ?? 0} total`} />
      {rows.length === 0 ? (
        <Empty>No orders yet.</Empty>
      ) : (
        <Table head={["Date", "Learner", "Items", "Total", "Refunded", "Paid with", "Status"]}>
          {rows.map((o) => {
            const p = people.get(o.user_id);
            return (
              <tr key={o.id}>
                <Td className="whitespace-nowrap">{formatDateTime(o.created_at)}</Td>
                <Td>
                  <Link href={`/admin/learners/${o.user_id}`} className="font-medium hover:text-brand hover:underline">
                    {p?.full_name || p?.email || "Unknown"}
                  </Link>
                </Td>
                <Td>{o.items.map((i) => i.title).join(", ")}</Td>
                <Td>{formatCents(o.amount_cents)}</Td>
                <Td>{o.refunded_cents ? formatCents(o.refunded_cents) : "—"}</Td>
                <Td>
                  {o.provider}
                  <div className="font-mono text-xs text-muted">{o.provider_payment}</div>
                </Td>
                <Td>
                  <StatusBadge status={o.status} />
                  {o.needs_review && (
                    <form action={clearOrderReview.bind(null, o.id)} className="mt-2 max-w-52 space-y-1 text-xs text-red-700 dark:text-red-400">
                      <p>⚠ {o.needs_review}</p>
                      <ConfirmSubmit>Mark handled</ConfirmSubmit>
                    </form>
                  )}
                </Td>
              </tr>
            );
          })}
        </Table>
      )}
      <Pagination page={page} lastPage={Math.max(1, Math.ceil((count ?? 0) / PER_PAGE))} href={(p) => withParams("/admin/orders", { page: p })} />
    </>
  );
}
