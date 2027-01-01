import type { Metadata } from "next";
import { saveInstructor } from "@/app/actions/admin";
import { NotConnected, PageHeader } from "@/components/admin/AdminUi";
import { AdminField, AdminForm } from "@/components/admin/FormKit";
import { requireAdmin } from "@/lib/admin";
import { adminDb } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Instructors" };

type Row = {
  id: string;
  name: string;
  credentials: string;
  license_type: string;
  license_number: string;
  license_expires: string | null;
  bio: string;
  qualifications: string;
};

export default async function InstructorsPage() {
  await requireAdmin("/admin/instructors");
  const description = "Course authors and their qualifications. Boards ask for these in applications and audits.";
  const db = adminDb();
  if (!db) return <><PageHeader title="Instructors" description={description} /><NotConnected /></>;
  const { data, error } = await db.from("instructors").select("*").order("name");
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Row[];

  return (
    <>
      <PageHeader title="Instructors" description={description} />
      <div className="mt-6 max-w-3xl space-y-3">
        {rows.map((r) => (
          <details key={r.id} className="rounded-xl border border-line p-5">
            <summary className="cursor-pointer font-semibold">{[r.name, r.credentials].filter(Boolean).join(", ")}</summary>
            <div className="mt-4">
              <Fields row={r} />
            </div>
          </details>
        ))}
        <details className="rounded-xl border border-line p-5" open={rows.length === 0}>
          <summary className="cursor-pointer font-semibold">Add an instructor</summary>
          <div className="mt-4">
            <Fields key={rows.length} />
          </div>
        </details>
      </div>
    </>
  );
}

function Fields({ row }: { row?: Row }) {
  return (
    <AdminForm action={saveInstructor} submit={row ? "Save" : "Add instructor"}>
      <input type="hidden" name="id" value={row?.id ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        <AdminField label="Full name" name="name" defaultValue={row?.name} required />
        <AdminField label="Credentials" name="credentials" defaultValue={row?.credentials} placeholder="e.g. MSN, RN" />
        <AdminField label="License type" name="license_type" defaultValue={row?.license_type} placeholder="e.g. RN" />
        <AdminField label="License number" name="license_number" defaultValue={row?.license_number} />
        <AdminField label="License expires" name="license_expires" type="date" defaultValue={row?.license_expires} />
      </div>
      <AdminField label="Short bio" name="bio" rows={3} defaultValue={row?.bio} />
      <AdminField
        label="Qualifications (private)"
        name="qualifications"
        rows={5}
        defaultValue={row?.qualifications}
        hint="Education, clinical experience and teaching experience, with dates."
      />
    </AdminForm>
  );
}
