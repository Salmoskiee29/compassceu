import type { Metadata } from "next";
import { saveBundle, saveOfferSettings } from "@/app/actions/admin";
import { NotConnected, PageHeader } from "@/components/admin/AdminUi";
import { AdminCheck, AdminField, AdminForm } from "@/components/admin/FormKit";
import { requireAdmin } from "@/lib/admin";
import { adminDb } from "@/lib/admin-data";
import { getAllCourses } from "@/lib/catalog";
import { categories, type Course } from "@/lib/courses";
import { dealTiers, isActive } from "@/lib/offers";
import type { BundleRow } from "@/lib/offers-data";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Offers" };

export default async function OffersPage() {
  await requireAdmin("/admin/offers");
  const description = "Bundles and discounts shown on the home page. Each one hides itself after its end date.";
  const db = adminDb();
  if (!db) return <><PageHeader title="Offers" description={description} /><NotConnected /></>;
  const [{ data, error }, courses, s] = await Promise.all([db.from("bundles").select("*").order("title"), getAllCourses(), getSettings()]);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as BundleRow[];
  const onSale = new Set(courses.filter((c) => c.status === "published").map((c) => c.slug));

  return (
    <>
      <PageHeader title="Offers" description={description} />
      <div className="mt-6 max-w-3xl space-y-8">
        <section className="rounded-xl border border-line p-5">
          <h2 className="mb-4 font-semibold">Site-wide offers</h2>
          <AdminForm action={saveOfferSettings}>
            <AdminCheck name="membershipEnabled" defaultChecked={s.membershipEnabled} label="Sell All Access (every course in the catalog on the day of purchase)" />
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField label="All Access price (USD)" name="membershipPrice" type="number" step="0.01" min={0} defaultValue={s.membershipPrice} />
              <AdminField label="All Access ends on" name="membershipEndsOn" type="date" defaultValue={s.membershipEndsOn} />
            </div>
            <AdminCheck
              name="dealEnabled"
              defaultChecked={s.dealEnabled}
              label={`Turn on Design a Deal (${dealTiers.map((t) => `${t.min}–${t.max} hours for $${t.price}`).join(", ")})`}
            />
          </AdminForm>
        </section>

        <section className="space-y-3">
          <h2 className="font-semibold">Bundles</h2>
          {rows.map((r) => {
            const missing = r.course_slugs.filter((c) => !onSale.has(c)).length;
            const state = !r.active ? "Off" : !isActive(r.ends_on) ? "Ended" : missing ? `Hidden: ${missing} courses not published` : "Showing";
            return (
              <details key={r.slug} className="rounded-xl border border-line p-5">
                <summary className="cursor-pointer">
                  <span className="font-semibold">{r.title}</span> <span className="text-sm text-muted">· {state}</span>
                </summary>
                <div className="mt-4">
                  <BundleForm row={r} courses={courses} />
                </div>
              </details>
            );
          })}
          <details className="rounded-xl border border-line p-5">
            <summary className="cursor-pointer font-semibold">Add a bundle</summary>
            <div className="mt-4">
              <BundleForm key={rows.length} courses={courses} />
            </div>
          </details>
        </section>
      </div>
    </>
  );
}

function BundleForm({ row, courses }: { row?: BundleRow; courses: Course[] }) {
  // Keep unpublished courses that are already in the bundle, so saving doesn't drop them.
  const known = new Set(courses.map((c) => c.slug));
  const options = [
    ...courses.map((c) => ({ slug: c.slug, label: `${c.title} (${c.units} h)${c.status === "published" ? "" : ", off sale"}` })),
    ...(row?.course_slugs ?? []).filter((s) => !known.has(s)).map((s) => ({ slug: s, label: `${s}, not published yet` })),
  ];
  return (
    <AdminForm action={saveBundle}>
      <input type="hidden" name="new" value={row ? "" : "1"} />
      <div className="grid gap-4 sm:grid-cols-2">
        <AdminField label="Title" name="title" defaultValue={row?.title} required />
        <AdminField label="ID" name="slug" defaultValue={row?.slug} readOnly={Boolean(row)} placeholder="e.g. rn-renewal-2027" required />
        <AdminField label="Price (USD)" name="price" type="number" step="0.01" min={0} defaultValue={row?.price} required />
        <AdminField label="Ends on" name="ends_on" type="date" defaultValue={row?.ends_on} required />
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Group</span>
          <select name="kind" defaultValue={row?.kind ?? "state"} className="input">
            <option value="state">License renewal</option>
            <option value="specialty">Specialty</option>
          </select>
        </label>
        <fieldset className="text-sm">
          <legend className="mb-1 font-medium">Show to</legend>
          <div className="flex gap-4 py-2">
            {categories.map((c) => (
              <AdminCheck key={c} name="professions" value={c} label={c} defaultChecked={row?.professions.includes(c)} />
            ))}
          </div>
        </fieldset>
      </div>
      <AdminField label="Short description" name="blurb" defaultValue={row?.blurb} />
      <fieldset className="text-sm">
        <legend className="mb-1 font-medium">Courses</legend>
        <div className="max-h-64 space-y-1.5 overflow-y-auto rounded-lg border border-line p-3">
          {options.length === 0 && <p className="text-muted">Publish courses first.</p>}
          {options.map((o) => (
            <AdminCheck key={o.slug} name="course_slugs" value={o.slug} label={o.label} defaultChecked={row?.course_slugs.includes(o.slug)} />
          ))}
        </div>
      </fieldset>
      <AdminCheck name="active" label="Show this bundle on the site" defaultChecked={row?.active} />
    </AdminForm>
  );
}
