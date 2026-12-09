import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/server";
import { readConnectionCardDetails } from "@/lib/gmail/card-details";

export const maxDuration = 60;
const input = z.object({
  connectionId: z.string().uuid(),
  after: z.string().uuid().optional(),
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
        { error: "Choose a valid Gmail connection." },
        { status: 400 },
      );
    return NextResponse.json(
      await readConnectionCardDetails(
        user.id,
        parsed.data.connectionId,
        parsed.data.after,
      ),
    );
  } catch {
    return NextResponse.json(
      {
        error:
          "Could not read card details. Check your Gmail connection and try again.",
      },
      { status: 400 },
    );
  }
}
