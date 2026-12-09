import { currencyMoney } from "@/lib/currency";
import { displayDate } from "@/lib/dates";
import type { Currency } from "@/types/currency";
import type {
  ComparisonPeriods,
  SpendingComparison,
  SpendingWindow,
} from "@/types/spending-comparison";

const windowLabel = (window: SpendingWindow) =>
  `${displayDate(window.start)}–${displayDate(window.end)} ${window.month.slice(0, 4)}`;

export default function SpendingComparisonSummary({
  comparison,
  periods,
  currency,
  ready,
}: {
  comparison: SpendingComparison;
  periods: Exclude<ComparisonPeriods, { kind: "unavailable" }>;
  currency: Currency;
  ready: boolean;
}) {
  const peak = Math.max(
    1,
    comparison.current.spending,
    comparison.previous.spending,
  );
  return (
    <>
      <div className="comparison-periods">
        {[
          { window: periods.current, summary: comparison.current },
          { window: periods.previous, summary: comparison.previous },
        ].map(({ window, summary }, index) => (
          <div key={window.month}>
            <span className="comparison-period-label">
              {index === 0 ? "Selected period" : "Previous period"}
            </span>
            <span>{windowLabel(window)}</span>
            <strong>{currencyMoney(summary.spending, currency)}</strong>
            <small>
              {summary.count} expense{" "}
              {summary.count === 1 ? "payment" : "payments"}
            </small>
            {ready && (
              <span className="comparison-period-track" aria-hidden="true">
                <i style={{ width: `${(summary.spending / peak) * 100}%` }} />
              </span>
            )}
          </div>
        ))}
      </div>
      {ready ? (
        <div className="comparison-change">
          <strong>
            {comparison.change === 0
              ? "No recorded change"
              : `${currencyMoney(Math.abs(comparison.change), currency)} ${comparison.change > 0 ? "more" : "less"} recorded spending`}
          </strong>
          <span>
            {comparison.percent !== null
              ? `${new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 1 }).format(Math.abs(comparison.percent))} ${comparison.change > 0 ? "increase" : comparison.change < 0 ? "decrease" : "change"}`
              : comparison.current.spending > 0
                ? "No previous-period spending for a percentage comparison."
                : "No spending recorded in either period."}
          </span>
        </div>
      ) : (
        <p className="comparison-pending">
          Change amounts and percentages are withheld until import coverage is
          verified.
        </p>
      )}
    </>
  );
}
