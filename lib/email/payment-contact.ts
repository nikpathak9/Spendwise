import type { PaymentContact } from "../../types/payment-receipt";
import { extractPaymentMerchant } from "./merchant";

const address = "([A-Za-z0-9*•._+-]+@[A-Za-z0-9.-]+)";
const cleanAddress = (value?: string) => value?.replace(/[.,;:]+$/, "");

export function extractPaymentContact(
  text: string,
  direction: PaymentContact["direction"],
): PaymentContact {
  const name = extractPaymentMerchant(text, direction === "from");
  const party =
    direction === "to"
      ? "recipient|payee|beneficiary|merchant"
      : "payer|sender|remitter";
  const movement = direction === "to" ? "to|towards" : "from";
  const labelledUpi = new RegExp(
    `(?:^|\\n)\\s*(?:${party})\\s+(?:UPI(?:\\s+ID)?|VPA)\\s*[:=]\\s*${address}`,
    "i",
  );
  const directionalUpi = new RegExp(
    `\\b(?:${movement})\\s+(?:VPA|UPI(?:\\s+ID)?)\\s*[:=]?\\s*${address}`,
    "i",
  );
  const paymentUpi = new RegExp(
    `\\b(?:paid|sent|transferred|credited)[^\\n]{0,100}\\b(?:${movement})\\s+${address}`,
    "i",
  );
  const upiId = cleanAddress(
    text.match(labelledUpi)?.[1] || text.match(directionalUpi)?.[1],
  );
  const labelledEmail = new RegExp(
    `(?:^|\\n)\\s*(?:${party})\\s+(?:e-?mail)(?:\\s+(?:id|address))?\\s*[:=]\\s*${address}`,
    "i",
  );
  const paymentAddress = cleanAddress(text.match(paymentUpi)?.[1]);
  // A VPA can resemble an email address. Its explicit VPA/UPI label wins.
  const email =
    cleanAddress(text.match(labelledEmail)?.[1]) ||
    (!upiId &&
    paymentAddress &&
    /^[^@*•]+@[^@]+\.[A-Za-z]{2,}$/.test(paymentAddress)
      ? paymentAddress
      : undefined);
  return {
    direction,
    ...(name !== "Unknown recipient" ? { name } : {}),
    ...(upiId || (paymentAddress && !email)
      ? { upiId: upiId || paymentAddress }
      : {}),
    ...(email ? { email } : {}),
  };
}
