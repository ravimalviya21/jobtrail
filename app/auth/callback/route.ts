import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";

/**
 * OAuth and email-link (PKCE) callback: exchanges ?code for a session cookie,
 * then sends the user on to ?next.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    console.error("[auth/callback]", error.message);
  }

  const description =
    searchParams.get("error_description") ?? "The sign-in link is invalid or has expired.";
  return NextResponse.redirect(
    `${origin}/auth/auth-error?message=${encodeURIComponent(description)}`,
  );
}
