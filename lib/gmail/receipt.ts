import { google } from "googleapis";
import { adminDb, decrypt } from "../server";
import { oauthClient } from "../gmail";
import { receiptFromMessage } from "../email/receipt";
import type { Transaction } from "../domain";

export async function loadTransactionReceipt(
  userId: string,
  transactionId: string,
) {
  const db = adminDb();
  const { data: row, error } = await db
    .from("transactions")
    .select("data")
    .eq("id", transactionId)
    .eq("user_id", userId)
    .single();
  if (error || !row) throw new Error("Transaction not found.");
  const transaction = row.data as Transaction;
  if (
    transaction.source !== "Gmail" ||
    !transaction.messageId ||
    !transaction.connectionId
  )
    throw new Error("This transaction has no linked payment email.");
  const { data: connection, error: connectionError } = await db
    .from("gmail_connections")
    .select("email,refresh_token")
    .eq("id", transaction.connectionId)
    .eq("user_id", userId)
    .single();
  if (connectionError || !connection)
    throw new Error("Reconnect Gmail to view this payment email's details.");
  const auth = oauthClient();
  auth.setCredentials({ refresh_token: decrypt(connection.refresh_token) });
  const { data: message } = await google
    .gmail({ version: "v1", auth })
    .users.messages.get({
      userId: "me",
      id: transaction.messageId,
      format: "full",
    });
  // Only return payment contact and source headers, never the email body or tokens.
  return receiptFromMessage(message, connection.email, transaction.kind);
}
