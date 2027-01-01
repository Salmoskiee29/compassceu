import { redirect } from "next/navigation";
import { writeCart } from "@/lib/cart";

// Pages can't change cookies, so the cart is emptied here after a successful payment.
export async function GET() {
  await writeCart([]);
  redirect("/dashboard?welcome=1");
}
