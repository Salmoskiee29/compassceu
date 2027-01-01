import "server-only";
import { cache } from "react";
import { getCatalog, isDemo } from "./catalog";
import { isActive, type Bundle, type OfferContext } from "./offers";
import { getSettings } from "./settings";
import { createAdminClient, hasAdminDb } from "./supabase/admin";

export type BundleRow = {
  slug: string;
  title: string;
  kind: Bundle["kind"];
  professions: Bundle["professions"];
  ends_on: string;
  course_slugs: string[];
  price: number;
  blurb: string;
  active: boolean;
};

const fromRow = (r: BundleRow): Bundle => ({
  slug: r.slug,
  title: r.title,
  kind: r.kind,
  professions: r.professions,
  endsOn: r.ends_on,
  courseSlugs: r.course_slugs,
  price: Number(r.price),
  blurb: r.blurb || undefined,
});

async function activeBundles(): Promise<Bundle[]> {
  if (isDemo) return (await import("./sample-data")).sampleBundles;
  if (!hasAdminDb()) return [];
  const { data, error } = await createAdminClient().from("bundles").select("*").eq("active", true).order("title");
  if (error) {
    console.error("[bundles]", error.message);
    return [];
  }
  return (data as BundleRow[]).map(fromRow);
}

export const getOfferContext = cache(async (): Promise<OfferContext> => {
  const [courses, bundles, s] = await Promise.all([getCatalog(), activeBundles(), getSettings()]);
  const onSale = new Set(courses.map((c) => c.slug));
  return {
    courses,
    // Hide expired bundles, and any bundle that lists a course that isn't published.
    bundles: bundles.filter((b) => isActive(b.endsOn) && b.courseSlugs.length > 0 && b.courseSlugs.every((c) => onSale.has(c))),
    membership:
      (isDemo || s.membershipEnabled) && courses.length > 0 && isActive(s.membershipEndsOn)
        ? { title: "All Access", price: s.membershipPrice, endsOn: s.membershipEndsOn }
        : null,
    dealEnabled: isDemo || s.dealEnabled,
  };
});
