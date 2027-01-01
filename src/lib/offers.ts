// Offer types and helpers (safe for Client Components). Bundles are stored in
// Supabase and edited in Admin → Offers; see src/lib/offers-data.ts.
import { type Category, type Course } from "./courses";

export type Bundle = {
  slug: string;
  title: string;
  /** "state" = license-renewal packs; "specialty" = topic packs. */
  kind: "state" | "specialty";
  professions: Category[];
  /** ISO date (inclusive, California time). The offer hides itself after this day. */
  endsOn: string;
  courseSlugs: string[];
  price: number;
  blurb?: string;
};

export type Membership = { title: string; price: number; endsOn: string };

/** "Design a Deal": pick any individual courses; the cart caps their price by total hours. */
export const dealTiers = [
  { min: 10, max: 15, price: 29 },
  { min: 16, max: 25, price: 39 },
  { min: 26, max: 35, price: 49 },
];

/** Everything pricing needs, loaded once per request. */
export type OfferContext = {
  courses: Course[];
  bundles: Bundle[];
  membership: Membership | null;
  dealEnabled: boolean;
};

export function bundleCourses(b: Bundle, courses: Course[]) {
  return b.courseSlugs.flatMap((s) => courses.find((c) => c.slug === s) ?? []);
}

export const totalHours = (list: Course[]) => Math.round(list.reduce((s, c) => s + c.units, 0) * 100) / 100;
export const totalPrice = (list: Course[]) => Math.round(list.reduce((s, c) => s + c.price, 0) * 100) / 100;

/** Today's date in California, as YYYY-MM-DD. */
export function californiaDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(now);
}

export function isActive(endsOn: string, now = new Date()) {
  return endsOn >= californiaDate(now);
}

export function formatEndDate(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
