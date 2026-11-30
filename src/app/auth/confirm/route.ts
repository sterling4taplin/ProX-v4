import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/url";

/**
 * Every email link (confirm sign-up, athlete invite, password reset) lands
 * here. We verify the link with Supabase, which signs the person in, then
 * send them on to the right page.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  const supabase = await createClient();
  let ok = false;

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  const to = request.nextUrl.clone();
  to.search = "";
  to.pathname = ok ? next : "/sign-in";
  if (!ok) to.searchParams.set("error", "link");
  return NextResponse.redirect(to);
}
