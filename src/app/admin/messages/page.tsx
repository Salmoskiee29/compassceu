import type { Metadata } from "next";
import { setMessageStatus } from "@/app/actions/admin";
import { Empty, NotConnected, PageHeader, Pagination, StatusBadge, withParams } from "@/components/admin/AdminUi";
import { ConfirmSubmit } from "@/components/admin/ConfirmSubmit";
import { requireAdmin } from "@/lib/admin";
import { adminDb, formatDateTime, pageFrom, PER_PAGE } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Messages" };

type Row = { id: string; name: string; email: string; message: string; status: "new" | "done"; created_at: string };

export default async function MessagesPage(props: PageProps<"/admin/messages">) {
  await requireAdmin("/admin/messages");
  const db = adminDb();
  if (!db) return <><PageHeader title="Messages" /><NotConnected /></>;
  const page = pageFrom((await props.searchParams).page);
  const { data, count, error } = await db
    .from("contact_messages")
    .select("id, name, email, message, status, created_at", { count: "exact" })
    .order("status", { ascending: false })
    .order("created_at", { ascending: false })
    .range((page - 1) * PER_PAGE, page * PER_PAGE - 1);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Row[];

  return (
    <>
      <PageHeader title="Messages" description="Sent through the contact form. New ones come first." />
      {rows.length === 0 ? (
        <Empty>No messages yet.</Empty>
      ) : (
        <ul className="mt-6 space-y-4">
          {rows.map((m) => (
            <li key={m.id} className="rounded-xl border border-line p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm">
                  <span className="font-semibold">{m.name}</span>{" "}
                  <a href={`mailto:${m.email}`} className="text-brand hover:underline">
                    {m.email}
                  </a>{" "}
                  <span className="text-muted">· {formatDateTime(m.created_at)}</span> <StatusBadge status={m.status} />
                </p>
                <form action={setMessageStatus.bind(null, m.id, m.status === "new" ? "done" : "new")}>
                  <ConfirmSubmit>{m.status === "new" ? "Mark done" : "Mark as new"}</ConfirmSubmit>
                </form>
              </div>
              <p className="mt-3 text-sm whitespace-pre-wrap break-words">{m.message}</p>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} lastPage={Math.max(1, Math.ceil((count ?? 0) / PER_PAGE))} href={(p) => withParams("/admin/messages", { page: p })} />
    </>
  );
}
