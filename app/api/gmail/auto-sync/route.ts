import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/server";
import { autoSyncConnection } from "@/lib/gmail/auto-sync";
import { GmailImportError, gmailFailureCode } from "@/lib/gmail/import-error";

export const maxDuration = 60;
const input = z.object({ connectionId: z.string().uuid() });
export async function POST(request: NextRequest) {
  if (
    !process.env.APP_URL ||
    request.headers.get("origin") !== new URL(process.env.APP_URL).origin
  )
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  try {
    const user = await requireUser();
    const parsed = input.safeParse(await request.json());
    if (!parsed.success)
      return NextResponse.json(
        { error: "Choose a valid Gmail connection." },
        { status: 400 },
      );
    return NextResponse.json(
      await autoSyncConnection(user.id, parsed.data.connectionId),
    );
  } catch (error) {
    const code = gmailFailureCode(error);
    const message =
      error instanceof GmailImportError
        ? error.message
        : ["401", "403"].includes(code)
          ? "Gmail access needs attention. Check or reconnect the inbox in Connections."
          : "Automatic sync could not finish. It will retry; you can also sync manually.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
