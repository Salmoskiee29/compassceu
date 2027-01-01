import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Table, Td } from "@/components/admin/AdminUi";
import { requireAdmin } from "@/lib/admin";
import { adminDb, formatDateTime } from "@/lib/admin-data";
import { getCatalog } from "@/lib/catalog";
import { categories, countsFor } from "@/lib/courses";
import { isEmailConfigured } from "@/lib/email";
import { paymentMode } from "@/lib/payments";
import { approvalNumber, getSettings } from "@/lib/settings";
import { comingSoon } from "@/lib/site";

export const metadata: Metadata = { title: "Launch checklist" };

type Item = { ok: boolean; label: string; todo: string; href?: string };

export default async function LaunchPage() {
  await requireAdmin("/admin/launch");
  const db = adminDb();
  const [s, courses] = await Promise.all([getSettings(), getCatalog()]);
  const schema = db ? await db.from("app_errors").select("id, message, path, created_at").order("id", { ascending: false }).limit(10) : null;
  const schemaOk = Boolean(schema && !schema.error);
  const errors = (schema?.data ?? []) as { id: number; message: string; path: string | null; created_at: string }[];
  const mode = paymentMode();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const names = { RN: "BRN", LVN: "BVNPT", CNA: "CDPH NAC" } as const;

  const items: Item[] = [
    { ok: schemaOk, label: "Database", todo: "Add the Supabase keys and run supabase/schema.sql in the SQL Editor." },
    { ok: courses.length > 0, label: `Published courses (${courses.length})`, todo: "Publish at least one real course.", href: "/admin/courses" },
    ...categories
      .filter((c) => courses.length === 0 || courses.some((x) => countsFor(x, c)))
      .map((c) => ({
        ok: Boolean(approvalNumber(s, c)),
        label: `${names[c]} provider approval (${c})`,
        todo: `Courses are marked "approval pending" for ${c} until the number is added.`,
        href: "/admin/settings",
      })),
    { ok: Boolean(s.supportEmail), label: "Support email", todo: "Add the address that answers learners.", href: "/admin/settings" },
    { ok: s.legalApproved, label: "Terms, privacy and refund policy", todo: "Have the owner review and approve the three pages.", href: "/admin/settings" },
    { ok: isEmailConfigured(), label: "Email sending", todo: "Set RESEND_API_KEY and EMAIL_FROM, with your domain verified in Resend." },
    { ok: siteUrl.startsWith("https://"), label: "Site address", todo: "Set NEXT_PUBLIC_SITE_URL to your https:// domain." },
    {
      ok: mode === "stripe",
      label: "Card payments",
      todo: mode === "test" ? "Checkout is in test mode: no card is charged." : "Checkout is closed until the Stripe keys are added.",
    },
    { ok: !comingSoon, label: "Site open to the public", todo: "Last step: set COMING_SOON to false in netlify.toml and redeploy." },
  ];
  const done = items.filter((i) => i.ok).length;

  return (
    <>
      <PageHeader title="Launch checklist" description="Checked live each time you open this page." aside={`${done} of ${items.length} done`} />
      <ul className="mt-6 divide-y divide-line rounded-xl border border-line">
        {items.map((i) => (
          <li key={i.label} className="flex items-start gap-3 p-4">
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                i.ok ? "bg-green-600 text-white" : "border-2 border-amber-500 text-amber-600"
              }`}
              aria-hidden="true"
            >
              {i.ok ? "✓" : "!"}
            </span>
            <div className="text-sm">
              <p className="font-semibold">
                {i.label} <span className="sr-only">{i.ok ? "(done)" : "(to do)"}</span>
              </p>
              {!i.ok && (
                <p className="mt-0.5 text-muted">
                  {i.todo}{" "}
                  {i.href && (
                    <Link href={i.href} className="font-medium text-brand hover:underline">
                      Open
                    </Link>
                  )}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>

      <h2 className="mt-10 font-display text-lg font-bold text-navy">Recent site errors</h2>
      {errors.length === 0 ? (
        <p className="mt-3 text-sm text-muted">None recorded.</p>
      ) : (
        <Table head={["When", "Page", "Error"]}>
          {errors.map((e) => (
            <tr key={e.id}>
              <Td className="whitespace-nowrap">{formatDateTime(e.created_at)}</Td>
              <Td className="font-mono text-xs">{e.path}</Td>
              <Td>{e.message}</Td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
