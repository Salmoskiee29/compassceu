import { createHash } from "node:crypto";
import { after } from "next/server";
import { sendContactNotice } from "@/lib/email";
import { createAdminClient, hasAdminDb } from "@/lib/supabase/admin";
import { validateContact } from "@/lib/validation";

const MAX_PER_HOUR = 5;

export async function POST(request: Request) {
  const data = await request.json().catch(() => null);
  if (!data || typeof data !== "object") {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // Hidden field that people never see. Bots fill it in; pretend it worked.
  if (data.website) return Response.json({ ok: true });

  const errors = validateContact(data);
  if (Object.keys(errors).length) {
    return Response.json({ errors }, { status: 422 });
  }
  if (!hasAdminDb()) return Response.json({ error: "Messages aren't available right now." }, { status: 503 });

  const ip =
    request.headers.get("x-nf-client-connection-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  const ipHash = createHash("sha256").update(`${process.env.SUPABASE_SECRET_KEY}:${ip}`).digest("hex").slice(0, 32);

  const db = createAdminClient();
  const { count } = await db
    .from("contact_messages")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .gte("created_at", new Date(Date.now() - 3600_000).toISOString());
  if ((count ?? 0) >= MAX_PER_HOUR) {
    return Response.json({ error: "Too many messages. Please try again in an hour." }, { status: 429 });
  }

  const message = { name: String(data.name).trim(), email: String(data.email).trim(), message: String(data.message).trim() };
  const { error } = await db.from("contact_messages").insert({ ...message, ip_hash: ipHash });
  if (error) {
    console.error("[contact]", error.message);
    return Response.json({ error: "We couldn't save your message. Please try again." }, { status: 500 });
  }
  after(() => sendContactNotice(message));

  return Response.json({ ok: true });
}
