import { google } from "googleapis";
import { adminDb, decrypt } from "../server";
import { oauthClient } from "../gmail";
import { claimGmailSync, releaseGmailSync } from "./sync-lock";
import {
  readAutoCursor,
  runAutoSyncBatch,
  ExpiredGmailHistory,
  hasAutoSyncWork,
} from "./auto-sync-engine";
import { importGmailMessage } from "./import-message";
import {
  gmailFailureCode,
  readGmailWithRetry,
  GmailImportError,
} from "./import-error";
import { paymentCandidateQuery } from "./search";
import type { GmailAutoSyncResult } from "../../types/gmail-auto-sync";
import { checkpointDue, nextDailySync } from "./daily-sync";

export async function autoSyncConnection(
  userId: string,
  connectionId: string,
): Promise<GmailAutoSyncResult> {
  const db = adminDb();
  const { data: previous, error: lookupError } = await db
    .from("gmail_connections")
    .select(
      "auto_sync_state,last_auto_sync,auto_sync_attempted_at,auto_sync_retry_after",
    )
    .eq("id", connectionId)
    .eq("user_id", userId)
    .single();
  if (lookupError || !previous)
    throw new GmailImportError(
      "Gmail connection could not be loaded. Refresh Connections and try again.",
    );
  const token = await claimGmailSync(
    db,
    userId,
    connectionId,
    hasAutoSyncWork(readAutoCursor(previous.auto_sync_state)) ? 10 : 86400,
  );
  if (!token)
    return {
      checked: 0,
      imported: 0,
      cardDetailsUpdated: 0,
      hasMore: hasAutoSyncWork(readAutoCursor(previous.auto_sync_state)),
      deferred: true,
      lastChecked: previous.last_auto_sync,
      nextCheckAt: new Date(
        Math.max(
          Date.now() + 60000,
          checkpointDue(
            {
              attemptedAt: previous.auto_sync_attempted_at,
              lastChecked: previous.last_auto_sync,
              retryAfter: previous.auto_sync_retry_after,
              pending: hasAutoSyncWork(
                readAutoCursor(previous.auto_sync_state),
              ),
            },
            Date.now(),
          ),
        ),
      ).toISOString(),
    };
  try {
    // Read again AFTER acquiring the lease; another tab may have completed a batch.
    const { data: connection, error } = await db
      .from("gmail_connections")
      .select("email,refresh_token,auto_sync_state")
      .eq("id", connectionId)
      .eq("user_id", userId)
      .eq("sync_lock", token)
      .single();
    if (error || !connection)
      throw new GmailImportError("Gmail connection is unavailable.");
    const auth = oauthClient();
    auth.setCredentials({ refresh_token: decrypt(connection.refresh_token) });
    const gmail = google.gmail({ version: "v1", auth });
    const { data: preferences, error: rulesError } = await db
      .from("preferences")
      .select("rules")
      .eq("user_id", userId)
      .maybeSingle();
    if (rulesError)
      throw new GmailImportError("Could not load category rules.");
    const result = await runAutoSyncBatch(
      readAutoCursor(connection.auto_sync_state),
      {
        profile: async () =>
          (
            await readGmailWithRetry(() =>
              gmail.users.getProfile({ userId: "me" }),
            )
          ).data.historyId || "",
        candidates: async (recovery) => {
          const response = await readGmailWithRetry(() =>
            gmail.users.messages.list({
              userId: "me",
              q: `after:${recovery.after} before:${recovery.before} ${paymentCandidateQuery}`,
              maxResults: 15,
              pageToken: recovery.page,
            }),
          );
          return {
            ids: (response.data.messages || []).flatMap((m) =>
              m.id ? [m.id] : [],
            ),
            nextPage: response.data.nextPageToken || undefined,
          };
        },
        history: async (startHistoryId, pageToken) => {
          try {
            const response = await readGmailWithRetry(() =>
              gmail.users.history.list({
                userId: "me",
                startHistoryId,
                pageToken,
                historyTypes: ["messageAdded"],
                maxResults: 15,
              }),
            );
            return {
              ids: (response.data.history || []).flatMap((h) =>
                (h.messagesAdded || []).flatMap((m) =>
                  m.message?.id ? [m.message.id] : [],
                ),
              ),
              historyId: response.data.historyId || "",
              nextPage: response.data.nextPageToken || undefined,
            };
          } catch (error) {
            if (gmailFailureCode(error) === "404")
              throw new ExpiredGmailHistory();
            throw error;
          }
        },
        importMessage: (messageId) =>
          importGmailMessage({
            db,
            gmail,
            userId,
            connectionId,
            inboxEmail: connection.email,
            messageId,
            rules: preferences?.rules || [],
          }),
      },
    );
    const lastChecked = new Date().toISOString();
    const { data: saved, error: saveError } = await db
      .from("gmail_connections")
      .update({
        auto_sync_state: result.cursor,
        last_auto_sync: lastChecked,
        auto_sync_retry_after: null,
        sync_lock: null,
        sync_lock_until: null,
      })
      .eq("id", connectionId)
      .eq("user_id", userId)
      .eq("sync_lock", token)
      .select("id");
    if (saveError || !saved?.length)
      throw new GmailImportError(
        "Could not save sync progress. Saved payments are retained; retrying is safe.",
      );
    return {
      checked: result.checked,
      imported: result.imported,
      cardDetailsUpdated: result.cardDetailsUpdated,
      hasMore: result.hasMore,
      lastChecked,
      nextCheckAt: new Date(
        result.hasMore ? Date.now() + 15000 : nextDailySync(Date.now()),
      ).toISOString(),
    };
  } catch (error) {
    // A failed daily job waits until tomorrow; manual scans still bypass this gate.
    await db
      .from("gmail_connections")
      .update({
        auto_sync_retry_after: new Date(
          nextDailySync(Date.now()),
        ).toISOString(),
      })
      .eq("id", connectionId)
      .eq("user_id", userId)
      .eq("sync_lock", token);
    throw error;
  } finally {
    await releaseGmailSync(db, userId, connectionId, token);
  }
}
