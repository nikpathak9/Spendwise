import type { PaymentReceipt } from "../../types/payment-receipt";

export function originalEmailUrl(receipt: PaymentReceipt): string | undefined {
  const id = receipt.threadId || receipt.messageId;
  if (!id || !/^[a-f0-9]{8,64}$/i.test(id)) return undefined;
  const url = new URL("https://mail.google.com/mail/u/0/");
  if (receipt.inboxEmail) url.searchParams.set("authuser", receipt.inboxEmail);
  url.hash = `all/${id}`;
  return url.toString();
}
