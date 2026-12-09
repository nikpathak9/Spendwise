import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/server";
import { loadTransactionReceipt } from "@/lib/gmail/receipt";

export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const user = await requireUser();
    const id = z
      .string()
      .uuid()
      .safeParse(request.nextUrl.searchParams.get("transactionId"));
    if (!id.success)
      return NextResponse.json(
        { error: "Choose a valid transaction." },
        { status: 400, headers },
      );
    return NextResponse.json(
      { receipt: await loadTransactionReceipt(user.id, id.data) },
      { headers },
    );
  } catch {
    return NextResponse.json(
      {
        error:
          "Payment email details are unavailable. Check your Gmail connection and try again.",
      },
      { status: 400, headers },
    );
  }
}
