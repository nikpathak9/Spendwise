import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/server";
import { syncConnection } from "@/lib/gmail";
import { gmailSyncMode } from "@/lib/gmail/sync-pagination";
export const maxDuration = 60;
export async function POST(request: NextRequest) {
  try {
    if (
      !process.env.APP_URL ||
      request.headers.get("origin") !== new URL(process.env.APP_URL).origin
    )
      return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
    const user = await requireUser(),
      { connectionId, mode } = await request.json();
    if (typeof connectionId !== "string")
      throw new Error("Choose a Gmail connection.");
    return NextResponse.json(
      await syncConnection(user.id, connectionId, gmailSyncMode(mode)),
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Sync failed" },
      { status: 400 },
    );
  }
}
