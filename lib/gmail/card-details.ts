import { google } from "googleapis";
import { adminDb, decrypt } from "../server";
import { oauthClient } from "../gmail";
import { receiptFromMessage } from "../email/receipt";
import {
  canReadCardDetails,
  cardReceiptMatchesPayment,
  enrichCardReceipt,
} from "../expenses/card-enrichment";
import type { Transaction } from "../domain";

export async function readConnectionCardDetails(
  userId: string,
  connectionId: string,
  after?: string,
) {
  const db = adminDb();
  const { data: connection, error: connectionError } = await db
    .from("gmail_connections")
    .select("email,refresh_token")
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
    .order("id")
    .limit(21);
  if (after) query = query.gt("id", after);
  const { data: rows, error } = await query;
  if (error) throw new Error("Could not load card payments.");
  const auth = oauthClient();
  auth.setCredentials({ refresh_token: decrypt(connection.refresh_token) });
  const gmail = google.gmail({ version: "v1", auth });
  let checked = 0,
    updated = 0,
    identified = 0,
    unresolved = 0,
    unavailable = 0;
  const batch = (rows || []).slice(0, 20);
  for (const row of batch) {
    const existing = row.data as Transaction;
    if (!canReadCardDetails(existing)) continue;
    let message;
    try {
      message = (
        await gmail.users.messages.get({
          userId: "me",
          id: existing.messageId!,
          format: "full",
        })
      ).data;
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
        "Could not read a card alert. Check the Gmail connection.",
      );
    }
    checked++;
    const receipt = receiptFromMessage(
      message,
      connection.email,
      existing.kind,
    );
    const changed = enrichCardReceipt(existing, receipt);
    const verified =
      receipt.cardIdentity?.status === "identified" &&
      cardReceiptMatchesPayment(existing, receipt);
    if (!changed) {
      if (verified) identified++;
      else unresolved++;
      continue;
    }
    const { data: saved, error: saveError } = await db
      .from("transactions")
      .update({ data: changed })
      .eq("id", row.id)
      .eq("user_id", userId)
      .eq("data", JSON.stringify(existing))
      .select("id");
    if (saveError)
      throw new Error("Could not save card details. It is safe to retry.");
    if (saved?.length) {
      updated++;
      if (verified) identified++;
      else unresolved++;
    } else unresolved++;
  }
  const hasMore = (rows?.length || 0) > batch.length;
  return {
    checked,
    updated,
    identified,
    unresolved,
    unavailable,
    hasMore,
    cursor: hasMore ? (batch.at(-1)!.id as string) : null,
  };
}
