import { currencies } from "../currency";
import type { Currency } from "../../types/currency";

const tokens = [...currencies, "Rs\\.?", "₹", "US\\$", "€", "£"].join("|");
const numeric = String.raw`\d[\d,]*(?:\.\d{1,3})?(?![\d.])`;
export const emailAmountPattern = `(?:${tokens})\\s*(${numeric})`;
export const emailAmountLiteralPattern = `(?:${tokens})\\s*${numeric}`;
export function emailAmountCurrency(text: string): Currency {
  const token = text
    .match(new RegExp(`(${tokens})\\s*\\d`, "i"))?.[1]
    .toUpperCase();
  if (!token || token === "₹" || /^RS\.?$/.test(token)) return "INR";
  if (token === "US$") return "USD";
  if (token === "€") return "EUR";
  if (token === "£") return "GBP";
  return token as Currency;
}
