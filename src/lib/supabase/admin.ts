import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, assertSupabaseEnv } from "@/lib/env";

/**
 * Supabase client with the SECRET key. It bypasses Row Level Security, so:
 *  - only use it on the server ("server-only" above enforces this)
 *  - only for things a normal user client can't do (e.g. sending invites)
 *  - always check permissions yourself before using it
 */
export function createAdminClient() {
  assertSupabaseEnv();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) {
    throw new Error(
      "SUPABASE_SECRET_KEY is missing. Add it in Netlify → Site configuration → " +
        "Environment variables, then redeploy.",
    );
  }
  return createClient(SUPABASE_URL, secret, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
