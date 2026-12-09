import type { Transaction } from "../domain";
import { currencyOf } from "../currency";
import { isActiveTransaction } from "./visibility";
import type { Currency } from "../../types/currency";
import type { ImportCoverageSnapshot } from "../../types/import-coverage";
import { PAYMENT_SCAN_QUERY_VERSION } from "../../types/import-coverage";
import type {
  ComparisonCoverage,
  ComparisonPeriods,
} from "../../types/spending-comparison";

export function comparisonCoverage(
  snapshot: ImportCoverageSnapshot,
  periods: Exclude<ComparisonPeriods, { kind: "unavailable" }>,
  items: Transaction[],
  currency: Currency,
): ComparisonCoverage {
  const emails = new Set(
    snapshot.inboxes.map((inbox) => inbox.email.toLowerCase()),
  );
  let unknownInbox = false;
  for (const item of items) {
    if (
      item.source !== "Gmail" ||
      item.kind !== "expense" ||
      !isActiveTransaction(item) ||
      currencyOf(item) !== currency ||
      ![periods.current, periods.previous].some(
        (period) => item.date >= period.start && item.date <= period.end,
      )
    )
      continue;
    const email =
      item.receipt?.inboxEmail ||
      snapshot.inboxes.find((inbox) => inbox.id === item.connectionId)?.email;
    if (email) emails.add(email.toLowerCase());
    else unknownInbox = true;
  }
  const checks = [...emails].sort().flatMap((email) =>
    [periods.current, periods.previous].map((period) => {
      const scan = snapshot.months.find(
        (item) =>
          item.inbox_email.toLowerCase() === email &&
          item.month === period.month,
      );
      const before = scan?.completed_before || null;
      const covered =
        scan?.completed_query_version === PAYMENT_SCAN_QUERY_VERSION &&
        before &&
        Date.parse(before) >= Date.parse(period.before);
      return {
        email,
        month: period.month,
        status: covered
          ? ("scanned" as const)
          : scan
            ? ("partial" as const)
            : ("not-scanned" as const),
        before,
      };
    }),
  );
  return {
    ready:
      checks.length > 0 &&
      !unknownInbox &&
      checks.every((check) => check.status === "scanned"),
    checks,
    unknownInbox,
    recordsOnly: !checks.length && !unknownInbox,
  };
}
