import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireUser } from "@/lib/server";
import { oauthClient } from "@/lib/gmail";
export async function GET() {
  try {
    const user = await requireUser();
    const state = crypto.randomUUID();
    (await cookies()).set(
      "gmail_oauth_state",
      JSON.stringify({ state, userId: user.id }),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 600,
      },
    );
    return NextResponse.redirect(
      oauthClient().generateAuthUrl({
        access_type: "offline",
        prompt: "consent select_account",
        scope: ["https://www.googleapis.com/auth/gmail.readonly"],
        state,
      }),
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unable to connect" },
      { status: 400 },
    );
  }
}
