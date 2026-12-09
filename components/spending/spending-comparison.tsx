"use client";
import { useMemo } from "react";
import { ArrowLeftRight } from "lucide-react";
import type { Transaction } from "@/lib/domain";
import type { Currency } from "@/types/currency";
import {
  comparisonPeriods,
  compareSpending,
} from "@/lib/expenses/spending-comparison";
import { comparisonCoverage } from "@/lib/expenses/comparison-coverage";
import { useIndiaDate } from "@/hooks/use-india-date";
import { useImportCoverage } from "@/hooks/use-import-coverage";
import ImportCoverageNotice from "./import-coverage-notice";
import CategoryChanges from "./category-changes";
import SpendingComparisonSummary from "./spending-comparison-summary";

export default function SpendingComparison({
  items,
  month,
  currency,
  owner,
  onImportMonth,
}: {
  items: Transaction[];
  month: string;
  currency: Currency;
  owner: string | null;
  onImportMonth: (month: string) => void;
}) {
  const date = useIndiaDate();
  const periods = useMemo(() => comparisonPeriods(month, date), [month, date]);
  const imports = useImportCoverage(
    owner,
    month,
    periods.kind !== "unavailable",
  );
  const comparison = useMemo(
    () =>
      periods.kind === "unavailable"
        ? null
        : compareSpending(items, periods, currency),
    [items, periods, currency],
  );
  const coverage = useMemo(
    () =>
      imports.data && periods.kind !== "unavailable"
        ? comparisonCoverage(imports.data, periods, items, currency)
        : undefined,
    [imports.data, periods, items, currency],
  );
  if (periods.kind === "unavailable" || !comparison)
    return (
      <section className="panel spending-comparison">
        <div className="panel-heading">
          <span className="comparison-heading-icon">
            <ArrowLeftRight size={17} aria-hidden="true" />
          </span>
          <h2>Compared with last month</h2>
        </div>
        <p className="comparison-unavailable">
          {periods.kind === "unavailable" && periods.reason === "first-day"
            ? "A fair comparison starts after the first completed day of this month."
            : "Comparisons are available for valid current and earlier months."}
        </p>
      </section>
    );
  const ready = Boolean(
    imports.mode === "live" &&
    !imports.loading &&
    !imports.error &&
    coverage?.ready,
  );
  return (
    <>
      <section
        className="panel spending-comparison"
        aria-label="Monthly spending comparison"
      >
        <div className="panel-heading">
          <span className="comparison-heading-icon">
            <ArrowLeftRight size={17} aria-hidden="true" />
          </span>
          <div>
            <h2>Compared with last month</h2>
            <p>
              {periods.kind === "elapsed"
                ? "Matched completed days; today is excluded."
                : "Full calendar months."}{" "}
              Uses the selected currency and accounts.
            </p>
          </div>
        </div>
        <SpendingComparisonSummary
          comparison={comparison}
          periods={periods}
          currency={currency}
          ready={ready}
        />
        <ImportCoverageNotice
          mode={imports.mode}
          loading={imports.loading}
          error={imports.error}
          coverage={coverage}
          onRetry={imports.retry}
          onImportMonth={onImportMonth}
          month={month}
        />
      </section>
      {ready && (
        <CategoryChanges
          key={`${month}:${currency}`}
          changes={comparison.categories}
          currency={currency}
        />
      )}
    </>
  );
}
