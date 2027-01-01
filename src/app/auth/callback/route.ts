import type { EmailOtpType } from "@supabase/supabase-js";
import { after, NextResponse, type NextRequest } from "next/server";
import { sendWelcome } from "@/lib/email";
import { siteOrigin } from "@/lib/site-url";
import { createAdminClient, hasAdminDb } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/validation";

// Email links land here. Two formats work:
//   ?code=…                     Supabase's default templates (same browser only)
//   ?token_hash=…&type=…        the templates in supabase/email-templates.md (any device)
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = await siteOrigin();
  const next = safeNext(searchParams.get("next"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const supabase = await createClient();
  const result = tokenHash && type
    ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
    : code
      ? await supabase.auth.exchangeCodeForSession(code)
      : null;

  if (result && !result.error) {
    const user = result.data.user;
    if (user?.email && hasAdminDb() && next !== "/reset-password") {
      // Only the first request to set welcomed_at sends the email.
      const { data } = await createAdminClient()
        .from("profiles")
        .update({ welcomed_at: new Date().toISOString() })
        .eq("id", user.id)
        .is("welcomed_at", null)
        .select("full_name");
      if (data?.length) after(() => sendWelcome(user.email!, data[0].full_name, origin));
    }
    return NextResponse.redirect(new URL(next, origin));
  }

  return NextResponse.redirect(new URL(next === "/reset-password" ? "/forgot-password?error=link" : "/sign-in?error=confirm", origin));
}
