import { google } from "googleapis";
import { adminDb, decrypt } from "../server";
import { oauthClient } from "../gmail";
import { gmailMonthBounds } from "./search";
import { importGmailMessage } from "./import-message";
import type { GmailMonthImportResult } from "../../types/workspace";
import { GmailImportError, readGmailWithRetry } from "./import-error";
import { claimGmailSync, releaseGmailSync } from "./sync-lock";
import {
  beginMonthScan,
  continueMonthScan,
  advanceMonthScan,
  monthScanQuery,
} from "./month-scan-state";
import {
  readMonthScan,
  startMonthScan,
  saveMonthScan,
  failMonthScan,
} from "./import-coverage";
import type { MonthScan } from "../../types/import-coverage";

export async function importGmailMonth(
  userId: string,
  connectionId: string,
  month: string,
  pageToken?: string,
  scanId?: string,
): Promise<GmailMonthImportResult> {
  gmailMonthBounds(month);
  if (Boolean(pageToken) !== Boolean(scanId))
    throw new GmailImportError(
      "Reload and start this monthly scan again; saved payments are retained.",
    );
  const db = adminDb();
  const { data: connection, error } = await db
    .from("gmail_connections")
    .select("email,refresh_token")
    .eq("id", connectionId)
    .eq("user_id", userId)
    .single();
  if (error || !connection)
    throw new GmailImportError("Gmail connection not found.");
  const lease = await claimGmailSync(db, userId, connectionId);
  if (!lease)
    throw new GmailImportError(
      "This inbox is already syncing. Wait for it to finish, then resume the monthly scan.",
    );
  let scan: MonthScan | null = null;
  try {
    const previous = await readMonthScan(db, userId, connection.email, month);
    if (pageToken) {
      try {
        scan = continueMonthScan(previous, connectionId, scanId, pageToken);
      } catch (error) {
        throw new GmailImportError(
          error instanceof Error ? error.message : "Restart this monthly scan.",
        );
      }
    } else {
      scan = beginMonthScan(
        userId,
        connection.email,
        connectionId,
        month,
        crypto.randomUUID(),
        new Date(),
        previous,
      );
      await startMonthScan(db, scan);
    }
    const query = monthScanQuery(scan);
    const auth = oauthClient();
    auth.setCredentials({ refresh_token: decrypt(connection.refresh_token) });
    const gmail = google.gmail({ version: "v1", auth });
    const listed = await readGmailWithRetry(() =>
      gmail.users.messages.list({
        userId: "me",
        q: query,
        maxResults: 15,
        pageToken,
      }),
    );
    const { data: preferences, error: preferenceError } = await db
      .from("preferences")
      .select("rules")
      .eq("user_id", userId)
      .maybeSingle();
    if (preferenceError)
      throw new GmailImportError("Could not load your category rules.");
    const result: GmailMonthImportResult = {
      scanId: scan.scan_id,
      checked: 0,
      imported: 0,
      skipped: 0,
      autoCategorized: 0,
      needsReview: 0,
      cardDetailsUpdated: 0,
      nextPageToken: listed.data.nextPageToken || null,
    };
    const messages = (listed.data.messages || []).filter((item) => item.id);
    for (let offset = 0; offset < messages.length; offset += 4) {
      const started = Date.now();
      // Independent messages use a small concurrency limit; indexes/CAS protect writes.
      // Await every in-flight import before returning an error so retrying stays safe.
      const outcomes = await Promise.allSettled(
        messages.slice(offset, offset + 4).map((item) =>
          importGmailMessage({
            db,
            gmail,
            userId,
            connectionId,
            inboxEmail: connection.email,
            messageId: item.id!,
            rules: preferences?.rules || [],
            month,
          }),
        ),
      );
      const failed = outcomes.find((outcome) => outcome.status === "rejected");
      if (failed?.status === "rejected") throw failed.reason;
      for (const outcome of outcomes) {
        if (outcome.status !== "fulfilled") continue;
        result.checked++;
        if (outcome.value === "automatic" || outcome.value === "review")
          result.imported++;
        if (outcome.value === "automatic") result.autoCategorized++;
        if (outcome.value === "review") result.needsReview++;
        if (outcome.value === "card-details") result.cardDetailsUpdated++;
        else if (outcome.value === "skipped") result.skipped++;
      }
      // Pace historical scans instead of repeatedly hitting Gmail's per-user limits.
      if (offset + 4 < messages.length) {
        const remaining = 1000 - (Date.now() - started);
        if (remaining > 0)
          await new Promise((resolve) => setTimeout(resolve, remaining));
      }
    }
    // Monthly rescans must not move the normal latest/history cursor or last-sync time.
    await saveMonthScan(
      db,
      scan,
      advanceMonthScan(scan, result.checked, result.nextPageToken, new Date()),
    );
    return result;
  } catch (error) {
    if (scan) await failMonthScan(db, scan).catch(() => undefined);
    throw error;
  } finally {
    await releaseGmailSync(db, userId, connectionId, lease);
  }
}
