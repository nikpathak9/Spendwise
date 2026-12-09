import type { Transaction } from "../domain";
import type { OverviewWeek } from "../../types/overview";
import { currencyOf } from "../currency";
import { isActiveTransaction } from "./visibility";

// Calendar buckets reconcile to gross captured INR spending, never a budget or forecast.
export function overviewWeeks(
  items: Transaction[],
  month: string,
): OverviewWeek[] {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return [];
  const [year, number] = month.split("-").map(Number);
  const days = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const date = (day: number) => `${month}-${String(day).padStart(2, "0")}`;
  const weeks = Array.from({ length: Math.ceil(days / 7) }, (_, index) => {
    const first = index * 7 + 1;
    const last = Math.min(first + 6, days);
    return {
      start: date(first),
      end: date(last),
      label: `${first}–${last}`,
      amount: 0,
    };
  });
  for (const item of items) {
    if (
      !isActiveTransaction(item) ||
      item.kind !== "expense" ||
      currencyOf(item) !== "INR"
    )
      continue;
    const week = weeks.find(
      (entry) => item.date >= entry.start && item.date <= entry.end,
    );
    if (week) week.amount += item.amount;
  }
  return weeks;
}
