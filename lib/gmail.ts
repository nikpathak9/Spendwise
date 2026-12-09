import { google } from "googleapis";
import { adminDb, decrypt, encrypt } from "./server";
import { gmailSyncPageToken, gmailSyncProgress } from "./gmail/sync-pagination";
import type { GmailSyncMode } from "../types/workspace";
import { importGmailMessage } from "./gmail/import-message";
import { paymentCandidateQuery } from "./gmail/search";
import { claimGmailSync, releaseGmailSync } from "./gmail/sync-lock";
import { GmailImportError } from "./gmail/import-error";
export function oauthClient() {
  if (
    !process.env.GOOGLE_CLIENT_ID ||
    !process.env.GOOGLE_CLIENT_SECRET ||
    !process.env.APP_URL
  )
    throw new Error(
      "Gmail is not configured. Add Google OAuth credentials and APP_URL.",
    );
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${process.env.APP_URL}/api/gmail/callback`,
  );
}
export async function syncConnection(
  userId: string,
  connectionId: string,
  mode: GmailSyncMode = "latest",
) {
  const db = adminDb();
  const token = await claimGmailSync(db, userId, connectionId);
  if (!token)
    throw new GmailImportError(
      "This inbox is already syncing. Try again shortly.",
    );
  try {
    return await syncUnlocked(userId, connectionId, mode);
  } finally {
    await releaseGmailSync(db, userId, connectionId, token);
  }
}
async function syncUnlocked(
  userId: string,
  connectionId: string,
  mode: GmailSyncMode,
) {
  const db = adminDb();
  const { data: connection, error } = await db
    .from("gmail_connections")
    .select("*")
    .eq("id", connectionId)
    .eq("user_id", userId)
    .single();
  if (error || !connection) throw new Error("Gmail connection not found.");
  const auth = oauthClient();
  auth.setCredentials({ refresh_token: decrypt(connection.refresh_token) });
  const gmail = google.gmail({ version: "v1", auth });
  // A bounded, manually requested 90-day scan. Repeated scans are idempotent.
  const listed = await gmail.users.messages.list({
    userId: "me",
    q: `newer_than:90d ${paymentCandidateQuery}`,
    maxResults: 50,
    pageToken: gmailSyncPageToken(mode, connection.page_token),
  });
  let imported = 0,
    skipped = 0,
    autoCategorized = 0,
    needsReview = 0,
    cardDetailsUpdated = 0;
  const { data: rulesRow, error: rulesError } = await db
    .from("preferences")
    .select("rules")
    .eq("user_id", userId)
    .maybeSingle();
  if (rulesError) throw new Error("Could not load your category rules.");
  for (const item of listed.data.messages || []) {
    if (!item.id) continue;
    const outcome = await importGmailMessage({
      db,
      gmail,
      userId,
      connectionId,
      inboxEmail: connection.email,
      messageId: item.id,
      rules: rulesRow?.rules || [],
    });
    if (outcome === "automatic" || outcome === "review") imported++;
    if (outcome === "review") needsReview++;
    if (outcome === "automatic") autoCategorized++;
    if (outcome === "card-details") cardDetailsUpdated++;
    if (outcome === "skipped" || outcome === "card-details") skipped++;
  }
  const pageToken = gmailSyncProgress(
    mode,
    connection.page_token,
    listed.data.nextPageToken,
  );
  const { error: updateError } = await db
    .from("gmail_connections")
    .update({
      last_sync: new Date().toISOString(),
      page_token: pageToken,
    })
    .eq("id", connectionId)
    .eq("user_id", userId);
  if (updateError)
    throw new Error("Could not save sync progress. It is safe to retry.");
  return {
    imported,
    skipped,
    autoCategorized,
    needsReview,
    cardDetailsUpdated,
    hasMore: Boolean(pageToken),
  };
}
export async function saveConnection(userId: string, code: string) {
  const client = oauthClient(),
    { tokens } = await client.getToken(code);
  client.setCredentials(tokens);
  const gmail = google.gmail({ version: "v1", auth: client });
  const { data: profile } = await gmail.users.getProfile({ userId: "me" });
  if (!profile.emailAddress || !tokens.refresh_token)
    throw new Error(
      "Google did not provide offline access. Reconnect and grant read-only access.",
    );
  const { error } = await adminDb()
    .from("gmail_connections")
    .upsert(
      {
        user_id: userId,
        email: profile.emailAddress,
        refresh_token: encrypt(tokens.refresh_token),
        page_token: null,
        auto_sync_state: {},
        last_auto_sync: null,
      },
      { onConflict: "user_id,email" },
    );
  if (error)
    throw new Error(
      "Unable to save the Gmail connection. Check the database migration.",
    );
}
