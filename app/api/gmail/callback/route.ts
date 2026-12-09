import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireUser } from "@/lib/server";
import { saveConnection } from "@/lib/gmail";
export async function GET(request: NextRequest) {
  const redirect = new URL("/", process.env.APP_URL || request.url);
  try {
    const jar = await cookies(),
      saved = jar.get("gmail_oauth_state")?.value;
    jar.delete("gmail_oauth_state");
    const user = await requireUser();
    if (!saved) throw new Error("Connection expired. Try again.");
    const expected = JSON.parse(saved),
      state = request.nextUrl.searchParams.get("state"),
      code = request.nextUrl.searchParams.get("code");
    if (
      !state ||
      state !== expected.state ||
      expected.userId !== user.id ||
      !code
    )
      throw new Error(
        "Gmail authorization was cancelled or could not be verified.",
      );
    await saveConnection(user.id, code);
    redirect.searchParams.set("connected", "1");
  } catch (e) {
    redirect.searchParams.set(
      "connection_error",
      e instanceof Error ? e.message : "Gmail connection failed.",
    );
  }
  return NextResponse.redirect(redirect);
}
