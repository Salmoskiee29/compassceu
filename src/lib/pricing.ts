// Cart pricing. Pure functions, used by the cart page AND the checkout action, so the
// server always recomputes the total itself and never trusts a price from the browser.
import { type Course, formatPrice, hoursLabel } from "./courses";
import { bundleCourses, dealTiers, totalHours, totalPrice, type OfferContext } from "./offers";

/** Cart item ids: "c:<course slug>", "b:<bundle slug>", or "m:all-access". */
export const MEMBERSHIP_ITEM = "m:all-access";

export type PricedLine = {
  id: string;
  kind: "course" | "bundle" | "membership";
  title: string;
  meta: string;
  /** Link for single courses. */
  href?: string;
  /** What this line adds to the total. */
  price: number;
  /** Price before it was covered by something else. */
  listPrice: number;
  /** Why the price is 0, e.g. "Included in RN Renewal" or "You already own this". */
  covered?: string;
  /** Shown when the buyer already owns part of a bundle. */
  notice?: string;
};

export type CartQuote = {
  lines: PricedLine[];
  /** Hours of individually added courses (not covered by anything else). */
  coursesCredits: number;
  deal?: { label: string; price: number; savings: number };
  /** Hours still needed for the first Design a Deal tier, if any. */
  hoursToDeal: number;
  total: number;
  /** New courses the learner gets on checkout (already-owned ones excluded). */
  courses: Course[];
  /** What was paid for each new course, used for refunds. Adds up to the total exactly. */
  allocation: { slug: string; version: number; cents: number }[];
};

export function isValidItem(id: string, ctx: OfferContext) {
  const [kind, slug] = [id.slice(0, 2), id.slice(2)];
  if (kind === "c:") return ctx.courses.some((c) => c.slug === slug);
  if (kind === "b:") return ctx.bundles.some((b) => b.slug === slug);
  return id === MEMBERSHIP_ITEM && ctx.membership !== null;
}

const cents = (n: number) => Math.round(n * 100) / 100;

export function quoteCart(ids: string[], ctx: OfferContext, owned: ReadonlySet<string> = new Set()): CartQuote {
  const items = [...new Set(ids)].filter((i) => isValidItem(i, ctx));
  const lines: PricedLine[] = [];
  const granted = new Map<string, Course>();
  const coveredBy = new Map<string, string>();
  const ownedText = "You already own this";
  const allocation: CartQuote["allocation"] = [];
  /** Gives the new courses in `list`, sharing `price` between them. */
  const grant = (list: Course[], price: number) => {
    const fresh = list.filter((c) => !owned.has(c.slug) && !granted.has(c.slug));
    fresh.forEach((c) => granted.set(c.slug, c));
    allocation.push(...allocateCents(Math.round(price * 100), fresh));
  };
  const ownedNotice = (list: Course[]) => {
    const n = list.filter((c) => owned.has(c.slug)).length;
    return n ? `You already own ${n} of these ${list.length} courses.` : undefined;
  };

  let total = 0;
  const m = items.includes(MEMBERSHIP_ITEM) ? ctx.membership : null;
  const ownsAll = ctx.courses.every((c) => owned.has(c.slug));
  if (m) {
    const price = ownsAll ? 0 : m.price;
    lines.push({
      id: MEMBERSHIP_ITEM,
      kind: "membership",
      title: m.title,
      meta: `All ${ctx.courses.length} courses in today's catalog`,
      price,
      listPrice: m.price,
      covered: ownsAll ? ownedText : undefined,
      notice: ownsAll ? undefined : ownedNotice(ctx.courses),
    });
    total += price;
    grant(ctx.courses, price);
  }

  for (const b of ctx.bundles.filter((b) => items.includes(`b:${b.slug}`))) {
    const list = bundleCourses(b, ctx.courses);
    const ownsBundle = list.every((c) => owned.has(c.slug));
    const nothingNew = list.every((c) => owned.has(c.slug) || granted.has(c.slug));
    const covered = ownsBundle ? ownedText : m ? `Included in ${m.title}` : nothingNew ? "These courses are already in your cart" : undefined;
    lines.push({
      id: `b:${b.slug}`,
      kind: "bundle",
      title: b.title,
      meta: `${list.length} courses · ${hoursLabel(totalHours(list))} · regularly ${formatPrice(totalPrice(list))}`,
      price: covered ? 0 : b.price,
      listPrice: b.price,
      covered,
      notice: covered ? undefined : ownedNotice(list),
    });
    if (!covered) total += b.price;
    list.forEach((c) => coveredBy.has(c.slug) || coveredBy.set(c.slug, b.title));
    grant(list, covered ? 0 : b.price);
  }

  const singles: Course[] = [];
  for (const id of items.filter((i) => i.startsWith("c:"))) {
    const c = ctx.courses.find((x) => x.slug === id.slice(2))!;
    const source = m?.title ?? coveredBy.get(c.slug);
    const covered = owned.has(c.slug) ? ownedText : source ? `Included in ${source}` : undefined;
    lines.push({
      id,
      kind: "course",
      title: c.title,
      meta: `#${c.code} · ${hoursLabel(c.units)} · ${c.category}`,
      href: `/courses/${c.slug}`,
      price: covered ? 0 : c.price,
      listPrice: c.price,
      covered,
    });
    if (!covered) singles.push(c);
  }

  // Design a Deal: cap the individually-added courses at the matching tier price.
  // Above the top tier the price is capped at the All Access price (or the top tier price
  // when there's no membership), so adding courses never makes the cart jump back up.
  const subtotal = totalPrice(singles);
  const hours = totalHours(singles);
  const top = dealTiers[dealTiers.length - 1];
  let capped: { label: string; price: number } | undefined;
  if (ctx.dealEnabled && hours >= dealTiers[0].min) {
    const tier = dealTiers.findLast((t) => hours >= t.min)!;
    capped =
      hours > top.max
        ? { label: `more than ${top.max} hours`, price: Math.max(ctx.membership?.price ?? 0, top.price) }
        : { label: `${tier.min}\u2013${tier.max} hours for ${formatPrice(tier.price)}`, price: tier.price };
  }
  const deal = capped && capped.price < subtotal ? { ...capped, savings: cents(subtotal - capped.price) } : undefined;
  total += deal ? deal.price : subtotal;
  grant(singles, deal ? deal.price : subtotal);

  return {
    lines,
    coursesCredits: hours,
    deal,
    hoursToDeal: ctx.dealEnabled && hours > 0 && hours < dealTiers[0].min ? cents(dealTiers[0].min - hours) : 0,
    total: cents(total),
    courses: [...granted.values()],
    allocation,
  };
}

/** Splits an amount across courses by list price. The parts always add up exactly. */
function allocateCents(totalCents: number, courses: Course[]) {
  const list = totalPrice(courses);
  let left = totalCents;
  return courses.map((c, i) => {
    const share =
      i === courses.length - 1 ? left : Math.min(left, Math.round(list > 0 ? (totalCents * c.price) / list : totalCents / courses.length));
    left -= share;
    return { slug: c.slug, version: c.version, cents: share };
  });
}
