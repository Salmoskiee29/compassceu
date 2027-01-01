import type { NextRequest } from "next/server";
import { getCourse } from "@/lib/catalog";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

type Row = {
  id: string;
  holder_name: string;
  course_slug: string;
  course_title: string | null;
  ceus: number;
  provider_line: string | null;
  issued_at: string;
  revoked: boolean;
};

export async function GET(request: NextRequest) {
  const id = (request.nextUrl.searchParams.get("id") ?? "").trim();
  if (!id || !isSupabaseConfigured) {
    return Response.json({ valid: false }, { status: 404 });
  }

  // verify_certificate is a security-definer function exposing only public fields.
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("verify_certificate", { cert_id: id });
  if (error) {
    // Never tell an employer "not found" when the lookup itself failed.
    console.error("[verify]", error.message);
    return Response.json({ valid: false, error: "The lookup isn't working right now. Please try again." }, { status: 503 });
  }
  const cert = (Array.isArray(data) ? data[0] : null) as Row | null;
  if (!cert) return Response.json({ valid: false }, { status: 404 });
  if (cert.revoked) return Response.json({ valid: false, revoked: true, id: cert.id });

  return Response.json({
    valid: true,
    id: cert.id,
    holder: cert.holder_name,
    course: cert.course_title ?? (await getCourse(cert.course_slug))?.title ?? cert.course_slug,
    units: Number(cert.ceus),
    provider: cert.provider_line,
    issuedOn: cert.issued_at,
  });
}
