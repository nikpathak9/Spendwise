import { today, type Transaction } from "@/lib/domain";
import { currencyOf, isCurrency, toMinorUnits } from "../currency";

export function transactionFromForm(
  data: FormData,
  existing: Partial<Transaction>,
  category: string,
): Transaction {
  const currency = String(data.get("currency") || currencyOf(existing));
  if (!isCurrency(currency)) throw new Error("Choose a supported currency.");
  const amount = toMinorUnits(String(data.get("amount")), currency);
  const merchant = String(data.get("merchant") || "").trim();
  const date = String(data.get("date") || "");
  const method = String(data.get("method"));
  const kind = String(data.get("kind"));
  const cardType =
    method === "Card"
      ? String(
          data.has("cardType")
            ? data.get("cardType") || ""
            : existing.cardType || "",
        )
      : "";
  const payerUpiId =
    method === "UPI"
      ? String(
          data.has("payerUpiId")
            ? data.get("payerUpiId") || ""
            : existing.payerUpiId || "",
        )
          .trim()
          .toLowerCase()
      : "";
  if (cardType && !["debit", "credit"].includes(cardType))
    throw new Error("Choose debit, credit, or unknown card type.");
  if (
    payerUpiId &&
    !/^[A-Za-z0-9._+-]{1,100}@[A-Za-z0-9.-]{2,50}$/.test(payerUpiId)
  )
    throw new Error("Enter a valid UPI ID for your own account.");
  if (!merchant || !category.trim())
    throw new Error("Merchant and category are required.");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date ||
    date > today()
  )
    throw new Error("Choose today's date or an earlier valid date.");
  if (!["UPI", "Card", "Bank transfer", "Cash"].includes(method))
    throw new Error("Choose a supported payment method.");
  if (!["expense", "income", "refund", "transfer"].includes(kind))
    throw new Error("Choose a supported transaction type.");
  return {
    ...existing,
    id: existing.id || crypto.randomUUID(),
    amount,
    currency,
    merchant,
    date,
    category: category.trim(),
    account: String(data.get("account") || "").trim() || "Unidentified account",
    method: method as Transaction["method"],
    cardType: cardType ? (cardType as "debit" | "credit") : undefined,
    payerUpiId: payerUpiId || undefined,
    kind: kind as Transaction["kind"],
    source: existing.source || "Manual",
    review: false,
    reviewDecision: "user",
    reviewReasons: [],
    reference: String(data.get("reference") || "").trim() || undefined,
  };
}
