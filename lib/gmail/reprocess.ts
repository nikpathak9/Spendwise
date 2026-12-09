import { google } from "googleapis";
import { adminDb, decrypt } from "../server";
import { oauthClient } from "../gmail";
import { paymentEmailText } from "../email/message-text";
import { parsePaymentEmail } from "../parser";
import { repairGmailCategory } from "../expenses/gmail-repair";
import type { Rule, Transaction } from "../domain";

export async function reprocessConnection(
  userId: string,
  connectionId: string,
  after?: string,
) {
  const db = adminDb();
  const { data: connection, error: connectionError } = await db
    .from("gmail_connections")
    .select("refresh_token")
    .eq("id", connectionId)
    .eq("user_id", userId)
    .single();
  if (connectionError || !connection)
    throw new Error("Gmail connection not found.");
  let query = db
    .from("transactions")
    .select("id,data")
    .eq("user_id", userId)
    .eq("data->>source", "Gmail")
    .eq("data->>connectionId", connectionId)
    .eq("data->>review", "true")
    .order("id")
    .limit(26);
  if (after) query = query.gt("id", after);
  const { data: rows, error } = await query;
  if (error) throw new Error("Could not load imports awaiting review.");
  const { data: preferences, error: preferencesError } = await db
    .from("preferences")
    .select("rules")
    .eq("user_id", userId)
    .maybeSingle();
  if (preferencesError) throw new Error("Could not load your category rules.");
  const rules: Rule[] = preferences?.rules || [];
  const auth = oauthClient();
  auth.setCredentials({ refresh_token: decrypt(connection.refresh_token) });
  const gmail = google.gmail({ version: "v1", auth });
  let updated = 0,
    categorized = 0,
    unavailable = 0,
    clearedReview = 0;
  const batch = (rows || []).slice(0, 25);
  for (const row of batch) {
    const existing = row.data as Transaction;
    if (!existing.messageId) continue;
    let message;
    try {
      const response = await gmail.users.messages.get({
        userId: "me",
        id: existing.messageId,
        format: "full",
      });
      message = response.data;
    } catch (error) {
      if (
        typeof error === "object" &&
        error &&
        "code" in error &&
        error.code === 404
      ) {
        unavailable++;
        continue;
      }
      throw new Error(
        "Could not read an imported payment alert. Reconnect Gmail if access has expired.",
      );
    }
    const subject =
      message.payload?.headers?.find((h) => h.name?.toLowerCase() === "subject")
        ?.value || "";
    const parsed = parsePaymentEmail(
      `${subject}\n${paymentEmailText(message.payload)}`,
      existing.date,
      existing.id,
      rules,
    );
    const repaired = repairGmailCategory(existing, parsed.transaction, rules);
    if (!repaired) continue;
    // Compare the whole original document so an edit made during the scan wins.
    const { data: saved, error: saveError } = await db
      .from("transactions")
      .update({ data: repaired })
      .eq("id", row.id)
      .eq("user_id", userId)
      .eq("data", JSON.stringify(existing))
      .select("id");
    if (saveError)
      throw new Error(
        "Could not save repaired categories. It is safe to retry.",
      );
    if (saved?.length) {
      updated++;
      if (
        existing.category === "Uncategorized" &&
        repaired.category !== "Uncategorized"
      )
        categorized++;
      if (!repaired.review) clearedReview++;
    }
  }
  const hasMore = (rows?.length || 0) > batch.length;
  return {
    processed: batch.length,
    updated,
    categorized,
    unavailable,
    clearedReview,
    hasMore,
    cursor: hasMore ? (batch.at(-1)!.id as string) : null,
  };
}
