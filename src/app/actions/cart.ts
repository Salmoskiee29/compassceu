"use server";

import { revalidatePath } from "next/cache";
import { readCart, writeCart } from "@/lib/cart";

// writeCart drops anything that isn't on sale, so ids from the browser are safe to pass in.

export async function addToCart(formData: FormData) {
  await writeCart([...(await readCart()), String(formData.get("item") ?? "")]);
  revalidatePath("/", "layout");
}

export async function removeFromCart(formData: FormData) {
  const id = String(formData.get("item") ?? "");
  await writeCart((await readCart()).filter((i) => i !== id));
  revalidatePath("/", "layout");
}

export async function clearCart() {
  await writeCart([]);
  revalidatePath("/", "layout");
}
