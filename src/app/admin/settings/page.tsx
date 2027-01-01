import type { Metadata } from "next";
import { saveSettings } from "@/app/actions/admin";
import { NotConnected, PageHeader } from "@/components/admin/AdminUi";
import { AdminCheck, AdminField, AdminForm } from "@/components/admin/FormKit";
import { requireAdmin } from "@/lib/admin";
import { adminDb } from "@/lib/admin-data";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireAdmin("/admin/settings");
  const description = "Provider approvals and contact details shown on the site and on new certificates.";
  if (!adminDb()) return <><PageHeader title="Settings" description={description} /><NotConnected /></>;
  const s = await getSettings();

  return (
    <>
      <PageHeader title="Settings" description={description} />
      <div className="mt-6 max-w-2xl">
        <AdminForm action={saveSettings} className="space-y-5">
          <AdminField label="Provider name" name="providerName" defaultValue={s.providerName} hint="Exactly as registered with the boards." required />
          <p className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Enter a provider number only after the board has issued it. It&apos;s printed on every new certificate. Certificates already
            issued don&apos;t change.
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            <AdminField label="BRN number (RN)" name="brnNumber" defaultValue={s.brnNumber} />
            <AdminField label="BVNPT number (LVN)" name="bvnptNumber" defaultValue={s.bvnptNumber} />
            <AdminField label="CDPH NAC number (CNA)" name="nacNumber" defaultValue={s.nacNumber} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <AdminField label="Support email" name="supportEmail" type="email" defaultValue={s.supportEmail} hint="Contact form messages are sent here." />
            <AdminField label="Office hours" name="supportHours" defaultValue={s.supportHours} placeholder="Mon–Fri, 9 AM – 5 PM PT" />
          </div>
          <AdminField label="Business address" name="address" defaultValue={s.address} />
          <AdminCheck
            name="legalApproved"
            defaultChecked={s.legalApproved}
            label={
              <>
                The owner has approved the{" "}
                <a href="/terms" target="_blank" className="text-brand underline">Terms</a>,{" "}
                <a href="/privacy" target="_blank" className="text-brand underline">Privacy</a> and{" "}
                <a href="/refund-policy" target="_blank" className="text-brand underline">Refund</a> pages (removes the Draft notice)
              </>
            }
          />
        </AdminForm>
      </div>
    </>
  );
}
