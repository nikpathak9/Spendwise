import { NextRequest, NextResponse } from "next/server";
import { requireUser, adminDb, decrypt } from "@/lib/server";
import { oauthClient } from "@/lib/gmail";
import { hasAutoSyncWork, readAutoCursor } from "@/lib/gmail/auto-sync-engine";
export async function GET() {
  try {
    const user = await requireUser();
    const { data, error } = await adminDb()
      .from("gmail_connections")
      .select(
        "id,email,last_sync,page_token,last_auto_sync,auto_sync_attempted_at,auto_sync_retry_after,auto_sync_state",
      )
      .eq("user_id", user.id);
    if (error) throw new Error("Unable to load Gmail connections.");
    return NextResponse.json({
      connections: (data || []).map(
        ({ page_token, auto_sync_state, ...c }) => ({
          ...c,
          hasMore: Boolean(page_token),
          autoSyncPending: hasAutoSyncWork(readAutoCursor(auto_sync_state)),
        }),
      ),
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unable to load connections" },
      { status: 400 },
    );
  }
}
export async function DELETE(request: NextRequest) {
  try {
    if (request.headers.get("origin") !== new URL(process.env.APP_URL!).origin)
      return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
    const user = await requireUser(),
      { id } = await request.json(),
      db = adminDb();
    const { data, error } = await db
      .from("gmail_connections")
      .select("refresh_token")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();
    if (error || !data) throw new Error("Connection not found.");
    try {
      await oauthClient().revokeToken(decrypt(data.refresh_token));
    } catch {
      throw new Error(
        "Could not revoke Google access. Try again, or revoke it in your Google Account first.",
      );
    }
    const { error: deleteError } = await db
      .from("gmail_connections")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (deleteError) throw new Error("Unable to remove connection.");
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Disconnect failed" },
      { status: 400 },
    );
  }
}
