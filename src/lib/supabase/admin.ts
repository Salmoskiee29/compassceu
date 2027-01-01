import "server-only";
import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabaseUrl } from "./env";

const secretKey = () => process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

/** True when both the Supabase URL and the secret key are in the environment. */
export function hasAdminDb() {
  return isSupabaseConfigured && Boolean(secretKey());
}

/**
 * Server-only client using the secret key. Bypasses Row Level Security, so only
 * use it inside Server Actions / Route Handlers after checking who the user is.
 */
export function createAdminClient() {
  const secret = secretKey();
  if (!supabaseUrl || !secret) {
    throw new Error("SUPABASE_SECRET_KEY is missing from .env.local.");
  }
  return createClient(supabaseUrl, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
