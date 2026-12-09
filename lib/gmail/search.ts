import { today } from "../domain";

export const paymentCandidateQuery =
  '-in:trash -in:spam {debited credited "payment successful" "payment completed" "spent on" "paid to" refund "credit card" "debit card" "card ending"}';

export function gmailMonthBounds(
  month: string,
  currentMonth = today().slice(0, 7),
) {
  if (!/^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/.test(month) || month > currentMonth)
    throw new Error("Choose a valid month up to the current month.");
  const [year, number] = month.split("-").map(Number);
  const indiaOffset = 330 * 60 * 1000;
  return {
    start: (Date.UTC(year, number - 1, 1) - indiaOffset) / 1000,
    end: (Date.UTC(year, number, 1) - indiaOffset) / 1000,
  };
}
export function gmailMonthQuery(month: string, currentMonth?: string) {
  const { start, end } = gmailMonthBounds(month, currentMonth);
  // Gmail date strings use PST. Epoch seconds preserve Indian calendar boundaries.
  return `after:${start - 1} before:${end} ${paymentCandidateQuery}`;
}
export function gmailMessageDate(
  internalDate: string | null | undefined,
): string {
  const value = Number(internalDate);
  if (
    !internalDate ||
    !Number.isFinite(value) ||
    value <= 0 ||
    value >= 8.64e15
  )
    throw new Error("The payment email has no valid receipt date.");
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}
