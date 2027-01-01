import "server-only";
import { cookies } from "next/headers";
import { getOfferContext } from "./offers-data";
import { isValidItem } from "./pricing";

export const CART_COOKIE = "cceu_cart";
const MAX_ITEMS = 60;

async function clean(ids: string[]) {
  const ctx = await getOfferContext();
  return [...new Set(ids)].filter((i) => isValidItem(i, ctx)).slice(0, MAX_ITEMS);
}

/** Cart item ids from the cart cookie (invalid or expired items are dropped). */
export async function readCart(): Promise<string[]> {
  const raw = (await cookies()).get(CART_COOKIE)?.value;
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return await clean(parsed.filter((x): x is string => typeof x === "string"));
  } catch {
    return [];
  }
}

export async function writeCart(ids: string[]) {
  const store = await cookies();
  const items = await clean(ids);
  if (items.length === 0) {
    store.delete(CART_COOKIE);
    return;
  }
  store.set(CART_COOKIE, JSON.stringify(items), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}
