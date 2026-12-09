import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/server";
import { importGmailMonth } from "@/lib/gmail/import-month";
import { GmailImportError } from "@/lib/gmail/import-error";

export const maxDuration = 60;
const input = z.object({
  connectionId: z.string().uuid(),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  pageToken: z.string().min(1).max(4096).optional(),
  scanId: z.string().uuid().optional(),
});
export async function POST(request: NextRequest) {
  try {
    if (
      !process.env.APP_URL ||
      request.headers.get("origin") !== new URL(process.env.APP_URL).origin
    )
      return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
    const user = await requireUser();
    const parsed = input.safeParse(await request.json());
    if (!parsed.success)
      return NextResponse.json(
        { error: "Choose a valid inbox and month." },
        { status: 400 },
      );
    return NextResponse.json(
      await importGmailMonth(
        user.id,
        parsed.data.connectionId,
        parsed.data.month,
        parsed.data.pageToken,
        parsed.data.scanId,
      ),
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof GmailImportError
            ? error.message
            : "Could not finish this month's scan. Saved imports are retained; check Gmail access and retry.",
      },
      { status: 400 },
    );
  }
}
