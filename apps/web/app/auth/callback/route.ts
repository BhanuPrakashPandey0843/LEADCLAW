import { safeInternalPath } from "@leadclaw/core";
import { NextResponse, connection, type NextRequest } from "next/server";
import { getEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Completes the magic-link sign-in: exchanges the one-time code for a session, makes sure
 * the new user has a workspace, then sends them on. Every failure goes back to sign-in
 * with a reason the page can explain.
 */
export async function GET(request: NextRequest) {
  // Mark this route as request-time before it reads any configuration. Without this, the
  // build tries to run the callback early, where the environment is not yet available.
  await connection();

  const { APP_BASE_URL } = getEnv();
  const code = request.nextUrl.searchParams.get("code");
  const next = safeInternalPath(request.nextUrl.searchParams.get("next"));

  if (code === null) {
    return NextResponse.redirect(new URL("/sign-in?error=missing-code", APP_BASE_URL));
  }

  const supabase = await createSupabaseServerClient();
  const { error: sessionError } = await supabase.auth.exchangeCodeForSession(code);
  if (sessionError) {
    return NextResponse.redirect(new URL("/sign-in?error=link-expired", APP_BASE_URL));
  }

  const { error: membershipError } = await supabase.rpc("ensure_membership");
  if (membershipError) {
    return NextResponse.redirect(new URL("/sign-in?error=setup", APP_BASE_URL));
  }

  return NextResponse.redirect(new URL(next, APP_BASE_URL));
}
