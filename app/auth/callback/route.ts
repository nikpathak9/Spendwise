import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { supabaseUrl, supabasePublicKey } from "@/lib/config/supabase";
import { authCallbackError } from "@/lib/auth/callback-error";
export async function GET(request: NextRequest) {
  const destination = new URL("/", process.env.APP_URL || request.url);
  const response = NextResponse.redirect(destination);
  function failed(code: string | null) {
    destination.searchParams.set("auth_error", authCallbackError(code));
    response.headers.set("Location", destination.toString());
    return response;
  }
  if (request.nextUrl.searchParams.has("error")) {
    return failed(
      request.nextUrl.searchParams.get("error_code") ||
        request.nextUrl.searchParams.get("error"),
    );
  }
  const code = request.nextUrl.searchParams.get("code"),
    url = supabaseUrl,
    key = supabasePublicKey;
  if (code && url && key) {
    const jar = await cookies();
    const db = createServerClient(url, key, {
      cookies: {
        getAll: () => jar.getAll(),
        setAll: (entries) =>
          entries.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          ),
      },
    });
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error) return response;
  }
  return failed(null);
}
