import { type Transaction, suggestCategory } from "./domain";
import {
  currencyOf,
  decimalAmount,
  isCurrency,
  toMinorUnits,
} from "./currency";
import { transactionCardType } from "./expenses/payment-sources";
import type { PaymentSourceRule } from "../types/payment-source";
import { isActiveTransaction } from "./expenses/visibility";
export function readCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (quoted) throw new Error("CSV contains an unclosed quoted field.");
  row.push(field);
  if (row.some(Boolean)) rows.push(row);
  return rows;
}
export function parseCsv(text: string): Transaction[] {
  const [headers, ...rows] = readCsv(text.replace(/^\uFEFF/, ""));
  if (!headers) throw new Error("The CSV file is empty.");
  const keys = headers.map((h) => h.trim().toLowerCase());
  for (const key of ["date", "merchant", "amount"])
    if (!keys.includes(key))
      throw new Error(
        `Missing column: ${key}. Use date, merchant, amount, category, method, account, kind, reference.`,
      );
  return rows.map((cells, i) => {
    const get = (k: string) => cells[keys.indexOf(k)]?.trim() || "";
    const date = get("date");
    const currency = get("currency").toUpperCase() || "INR";
    if (!isCurrency(currency))
      throw new Error(`Row ${i + 2}: unsupported currency.`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      Number.isNaN(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date
    )
      throw new Error(`Row ${i + 2}: use a valid YYYY-MM-DD date.`);
    if (!get("merchant"))
      throw new Error(`Row ${i + 2}: merchant is required.`);
    const method = get("method") || "UPI",
      kind = get("kind") || "expense";
    const cardType = get("card_type").toLowerCase();
    const payerUpiId = get("payer_upi_id").toLowerCase();
    if (
      cardType &&
      (method !== "Card" || !["debit", "credit"].includes(cardType))
    )
      throw new Error(
        `Row ${i + 2}: card_type must be debit or credit for a Card payment.`,
      );
    if (
      payerUpiId &&
      (method !== "UPI" ||
        !/^[A-Za-z0-9._+-]{1,100}@[A-Za-z0-9.-]{2,50}$/.test(payerUpiId))
    )
      throw new Error(
        `Row ${i + 2}: payer_upi_id must be your UPI ID for a UPI payment.`,
      );
    if (
      !["UPI", "Card", "Bank transfer", "Cash"].includes(method) ||
      !["expense", "income", "refund", "transfer"].includes(kind)
    )
      throw new Error(`Row ${i + 2}: unsupported method or kind.`);
    return {
      id: crypto.randomUUID(),
      date,
      merchant: get("merchant"),
      amount: toMinorUnits(get("amount"), currency),
      ...(currency !== "INR" ? { currency } : {}),
      category: get("category") || suggestCategory(get("merchant")),
      method: method as Transaction["method"],
      kind: kind as Transaction["kind"],
      account: get("account") || "Unidentified account",
      source: "CSV",
      review: true,
      reference: get("reference") || undefined,
      ...(cardType ? { cardType: cardType as "debit" | "credit" } : {}),
      ...(payerUpiId ? { payerUpiId } : {}),
    };
  });
}
const escapeCell = (v: string) =>
  `"${(/^[=+@\-\t\r]/.test(v) ? "'" : "") + v.replaceAll('"', '""')}"`;
export function exportCsv(
  items: Transaction[],
  sourceRules: PaymentSourceRule[] = [],
) {
  return [
    "date,merchant,amount,category,method,account,kind,reference,card_type,payer_upi_id,currency",
    ...items
      .filter(isActiveTransaction)
      .map((t) =>
        [
          t.date,
          t.merchant,
          decimalAmount(t.amount, currencyOf(t)),
          t.category,
          t.method,
          t.account,
          t.kind,
          t.reference || "",
          t.method === "Card" ? transactionCardType(t, sourceRules) || "" : "",
          t.payerUpiId || "",
          currencyOf(t),
        ]
          .map(escapeCell)
          .join(","),
      ),
  ].join("\r\n");
}
