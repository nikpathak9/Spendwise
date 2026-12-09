import { google } from "googleapis";
import { adminDb, decrypt } from "../server";
import { oauthClient } from "../gmail";
import { paymentEmailText } from "../email/message-text";
import { receiptFromMessage } from "../email/receipt";
import { parsePaymentEmail } from "../parser";
import { canAuditImport, excludeImport } from "../expenses/import-review";
import type { Transaction } from "../domain";
import { currencyOf } from "../currency";

export async function auditConnection(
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
  if (error) throw new Error("Could not load imported payments.");
  const auth = oauthClient();
  auth.setCredentials({ refresh_token: decrypt(connection.refresh_token) });
  const gmail = google.gmail({ version: "v1", auth });
  const batch = (rows || []).slice(0, 20);
  let checked = 0,
    excluded = 0,
    unavailable = 0;
  for (const row of batch) {
    const existing = row.data as Transaction;
    if (!canAuditImport(existing)) continue;
    let message;
    try {
      const response = await gmail.users.messages.get({
        userId: "me",
        id: existing.messageId!,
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
        "Could not check payment alerts. Reconnect Gmail if access has expired.",
      );
    }
    checked++;
    const subject =
      message.payload?.headers?.find(
        (header) => header.name?.toLowerCase() === "subject",
      )?.value || "";
    const result = parsePaymentEmail(
      `${subject}\n${paymentEmailText(message.payload)}`,
      existing.date,
      existing.id,
    );
    if (
      result.transaction?.amount === existing.amount &&
      currencyOf(result.transaction) === currencyOf(existing)
    )
      continue;
    const reason = result.transaction
      ? "amount-mismatch"
      : result.rejection || "not-confirmed";
    const changed = excludeImport(existing, reason, new Date().toISOString());
    if (!changed) continue;
    changed.receipt =
      existing.receipt ||
      receiptFromMessage(message, connection.email, existing.kind);
    const { data: saved, error: saveError } = await db
      .from("transactions")
      .update({ data: changed })
      .eq("id", row.id)
      .eq("user_id", userId)
      .eq("data", JSON.stringify(existing))
      .select("id");
    if (saveError)
      throw new Error("Could not save the import check. It is safe to retry.");
    if (saved?.length) excluded++;
  }
  const hasMore = (rows?.length || 0) > batch.length;
  return {
    checked,
    excluded,
    unavailable,
    hasMore,
    cursor: hasMore ? (batch.at(-1)!.id as string) : null,
  };
}
