import type { Instrumentation } from "next";

// Saves server errors to app_errors, shown in Admin → Launch checklist.
export const onRequestError: Instrumentation.onRequestError = async (err, request) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return;
  const message = (err instanceof Error ? err.message : String(err)).slice(0, 1000);
  const digest = typeof err === "object" && err !== null && "digest" in err ? String(err.digest).slice(0, 100) : null;
  try {
    await fetch(`${url}/rest/v1/app_errors`, {
      method: "POST",
      headers: {
        apikey: key,
        ...(key.startsWith("sb_") ? {} : { Authorization: `Bearer ${key}` }),
        "Content-Type": "application/json",
      },
      // The path only: query strings can hold email links and session ids.
      body: JSON.stringify({ message, digest, path: request.path.split("?")[0].slice(0, 300) }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // Logging must never cause another error.
  }
};
