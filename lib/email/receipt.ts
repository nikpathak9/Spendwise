import type { Transaction } from "../domain";
import type { PaymentReceipt } from "../../types/payment-receipt";
import { paymentEmailText, type EmailPart } from "./message-text";
import { extractPaymentContact } from "./payment-contact";
import { assessPaymentEmail } from "./payment-evidence";
import { readEmailCard } from "./card-identity";

type ReceiptMessage = {
  id?: string | null;
  threadId?: string | null;
  internalDate?: string | null;
  payload?:
    | (EmailPart & {
        headers?: { name?: string | null; value?: string | null }[] | null;
      })
    | null;
};

function headerText(text: string): string {
  return text
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ")
    .trim()
    .slice(0, 300);
}

export function receiptFromMessage(
  message: ReceiptMessage,
  inboxEmail: string,
  kind: Transaction["kind"],
): PaymentReceipt {
  const header = (name: string) =>
    headerText(
      message.payload?.headers?.find(
        (item) => item.name?.toLowerCase() === name,
      )?.value || "",
    );
  const sender = header("from");
  const senderEmail = sender.match(
    /[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
  )?.[0];
  const senderName = senderEmail
    ? sender
        .replace(/<[^>]*>/g, "")
        .replace(senderEmail, "")
        .replace(/^["' ]+|["' ]+$/g, "")
        .trim()
    : sender;
  const milliseconds = Number(message.internalDate);
  const receivedAt =
    message.internalDate &&
    Number.isFinite(milliseconds) &&
    milliseconds > 0 &&
    milliseconds < 8.64e15
      ? new Date(milliseconds).toISOString()
      : undefined;
  const body = paymentEmailText(message.payload);
  return {
    assessment: assessPaymentEmail(`${header("subject")}\n${body}`),
    cardIdentity: readEmailCard(header("subject"), body, senderEmail),
    contact: extractPaymentContact(
      body,
      kind === "income" || kind === "refund" ? "from" : "to",
    ),
    ...(senderName ? { senderName } : {}),
    ...(senderEmail ? { senderEmail } : {}),
    inboxEmail,
    ...(header("subject") ? { subject: header("subject") } : {}),
    ...(receivedAt ? { receivedAt } : {}),
    ...(message.id ? { messageId: message.id } : {}),
    ...(message.threadId ? { threadId: message.threadId } : {}),
  };
}
