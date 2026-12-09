import type { gmail_v1 } from "googleapis";
import { adminDb } from "../server";
import type { Rule, Transaction } from "../domain";
import { parsePaymentEmail } from "../parser";
import { paymentEmailText } from "../email/message-text";
import { receiptFromMessage } from "../email/receipt";
import {
  canReadCardDetails,
  cardReceiptMatchesPayment,
  enrichCardReceipt,
} from "../expenses/card-enrichment";
import { gmailMessageDate } from "./search";
import {
  GmailImportError,
  gmailFailureCode,
  gmailFailureReason,
  readGmailWithRetry,
} from "./import-error";

export type MessageImportResult =
  "skipped" | "card-details" | "automatic" | "review";
export async function importGmailMessage({
  db,
  gmail,
  userId,
  connectionId,
  inboxEmail,
  messageId,
  rules,
  month,
}: {
  db: ReturnType<typeof adminDb>;
  gmail: gmail_v1.Gmail;
  userId: string;
  connectionId: string;
  inboxEmail: string;
  messageId: string;
  rules: Rule[];
  month?: string;
}): Promise<MessageImportResult> {
  const { data: known, error: knownError } = await db
    .from("transactions")
    .select("id,data")
    .eq("user_id", userId)
    .eq("data->>messageId", messageId)
    .eq("data->>connectionId", connectionId)
    .limit(1);
  if (knownError)
    throw new GmailImportError("Could not check imported payment alerts.");
  const existing = known?.[0]?.data as Transaction | undefined;
  if (
    existing &&
    (!canReadCardDetails(existing) ||
      (!month && existing.receipt?.cardIdentity?.version === 1) ||
      (existing.receipt?.cardIdentity?.status === "identified" &&
        cardReceiptMatchesPayment(existing, existing.receipt)))
  )
    return "skipped";
  let message: gmail_v1.Schema$Message;
  try {
    message = (
      await readGmailWithRetry(() =>
        gmail.users.messages.get({
          userId: "me",
          id: messageId,
          format: "full",
        }),
      )
    ).data;
  } catch (error) {
    if (
      typeof error === "object" &&
      error &&
      "code" in error &&
      error.code === 404
    )
      return "skipped";
    const code = gmailFailureCode(error);
    if (
      ["rateLimitExceeded", "userRateLimitExceeded"].includes(
        gmailFailureReason(error),
      )
    )
      throw new GmailImportError(
        "Gmail temporarily limited the scan. Wait a moment, then resume; saved payments are retained.",
      );
    throw new GmailImportError(
      `Could not read a payment alert${code ? ` (Gmail ${code})` : ""}. Check the Gmail connection and retry.`,
    );
  }
  let date: string;
  if (message.labelIds?.some((label) => label === "SPAM" || label === "TRASH"))
    return "skipped";
  try {
    date = gmailMessageDate(message.internalDate);
  } catch {
    return "skipped";
  }
  if (month && !date.startsWith(month)) return "skipped";
  if (existing) {
    const changed = enrichCardReceipt(
      existing,
      receiptFromMessage(message, inboxEmail, existing.kind),
    );
    if (!changed) return "skipped";
    const { data: saved, error } = await db
      .from("transactions")
      .update({ data: changed })
      .eq("id", known![0].id)
      .eq("user_id", userId)
      .eq("data", JSON.stringify(existing))
      .select("id");
    if (error)
      throw new GmailImportError(
        "Could not save card details. It is safe to retry.",
      );
    return saved?.length ? "card-details" : "skipped";
  }
  const subject =
    message.payload?.headers?.find(
      (header) => header.name?.toLowerCase() === "subject",
    )?.value || "";
  const result = parsePaymentEmail(
    `${subject}\n${paymentEmailText(message.payload)}`,
    date,
    crypto.randomUUID(),
    rules,
  );
  if (!result.transaction) return "skipped";
  const transaction = {
    ...result.transaction,
    messageId,
    connectionId,
    receipt: receiptFromMessage(message, inboxEmail, result.transaction.kind),
  };
  const { error } = await db
    .from("transactions")
    .insert({ id: transaction.id, user_id: userId, data: transaction });
  if (error) {
    if (error.code === "23505") return "skipped";
    throw new GmailImportError("Could not save an imported transaction.");
  }
  return transaction.review ? "review" : "automatic";
}
