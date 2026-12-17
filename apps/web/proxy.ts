import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getEnv } from "@/lib/env";

const PROTECTED_PREFIX = "/dashboard";

/**
 * Runs before every page. Refreshes the Supabase session cookies, and sends signed-out
 * visitors away from the dashboard. This is an optimistic check only: every page and
 * Server Action still applies row level security to its own data.
 */
export async function proxy(request: NextRequest) {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } = getEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // getClaims verifies the token itself rather than calling the database on every request.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);

  if (request.nextUrl.pathname.startsWith(PROTECTED_PREFIX) && !signedIn) {
    const signIn = request.nextUrl.clone();
    signIn.pathname = "/sign-in";
    signIn.search = "";
    return NextResponse.redirect(signIn);
  }

  // Signed-in visitors skip the auth screens. A callback error is still shown.
  const { pathname, searchParams } = request.nextUrl;
  const onAuthPage = pathname === "/sign-in" || pathname === "/sign-up";
  if (signedIn && onAuthPage && request.method === "GET" && !searchParams.has("error")) {
    const home = request.nextUrl.clone();
    home.pathname = "/dashboard";
    home.search = "";
    const redirect = NextResponse.redirect(home);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
