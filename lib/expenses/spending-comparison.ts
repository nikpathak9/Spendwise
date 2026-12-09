import type { Transaction } from "../domain";
import type { Currency } from "../../types/currency";
import type {
  ComparisonPeriods,
  SpendingComparison,
  SpendingWindow,
} from "../../types/spending-comparison";
import { monthlySpending } from "./spending";

function previousMonth(month: string) {
  const [year, number] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, number - 2, 1));
  return date.toISOString().slice(0, 7);
}
const daysInMonth = (month: string) => {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number, 0)).getUTCDate();
};
function windowFor(month: string, day: number): SpendingWindow {
  const end = `${month}-${String(day).padStart(2, "0")}`;
  return {
    month,
    start: `${month}-01`,
    end,
    before: new Date(
      Date.parse(`${end}T00:00:00+05:30`) + 86400000,
    ).toISOString(),
  };
}

export function comparisonPeriods(
  month: string,
  currentDate: string,
): ComparisonPeriods {
  if (
    !/^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(month) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(currentDate)
  )
    return { kind: "unavailable", reason: "invalid" };
  const parsedDate = Date.parse(`${currentDate}T00:00:00Z`);
  if (
    !Number.isFinite(parsedDate) ||
    new Date(parsedDate).toISOString().slice(0, 10) !== currentDate
  )
    return { kind: "unavailable", reason: "invalid" };
  const currentMonth = currentDate.slice(0, 7);
  if (month > currentMonth) return { kind: "unavailable", reason: "future" };
  const previous = previousMonth(month);
  if (month < currentMonth)
    return {
      kind: "full",
      current: windowFor(month, daysInMonth(month)),
      previous: windowFor(previous, daysInMonth(previous)),
    };
  const completed = Math.min(
    Number(currentDate.slice(8)) - 1,
    daysInMonth(previous),
    daysInMonth(month),
  );
  if (completed <= 0) return { kind: "unavailable", reason: "first-day" };
  return {
    kind: "elapsed",
    current: windowFor(month, completed),
    previous: windowFor(previous, completed),
  };
}

export function compareSpending(
  items: Transaction[],
  periods: Exclude<ComparisonPeriods, { kind: "unavailable" }>,
  currency: Currency,
): SpendingComparison {
  const summarize = (window: SpendingWindow) =>
    monthlySpending(
      items.filter(
        (item) => item.date >= window.start && item.date <= window.end,
      ),
      window.month,
      currency,
    );
  const current = summarize(periods.current),
    previous = summarize(periods.previous);
  const names = new Set(
    [...current.categories, ...previous.categories].map((item) => item.name),
  );
  const categories = [...names]
    .map((name) => {
      const currentValue =
        current.categories.find((item) => item.name === name)?.value || 0;
      const previousValue =
        previous.categories.find((item) => item.name === name)?.value || 0;
      return {
        name,
        current: currentValue,
        previous: previousValue,
        change: currentValue - previousValue,
      };
    })
    .filter((item) => item.change !== 0)
    .sort(
      (a, b) =>
        Math.abs(b.change) - Math.abs(a.change) || a.name.localeCompare(b.name),
    );
  const change = current.spending - previous.spending;
  return {
    current,
    previous,
    change,
    percent: previous.spending > 0 ? change / previous.spending : null,
    categories,
  };
}
