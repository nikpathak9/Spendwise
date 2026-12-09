"use client";
import { LoaderCircle, ShieldAlert, ShieldCheck } from "lucide-react";
import { monthLabel } from "@/lib/dates";
import type { ComparisonCoverage } from "@/types/spending-comparison";

export default function ImportCoverageNotice({
  mode,
  loading,
  error,
  coverage,
  onRetry,
  onImportMonth,
  month,
}: {
  mode: "live" | "demo";
  loading: boolean;
  error?: string;
  coverage?: ComparisonCoverage;
  onRetry: () => void;
  onImportMonth: (month: string) => void;
  month: string;
}) {
  const ready = coverage?.ready;
  const title =
    mode === "demo"
      ? "Sample data · coverage unverified"
      : loading
        ? "Checking import coverage…"
        : error
          ? "Coverage unavailable"
          : ready
            ? "Email scans cover both comparison periods"
            : "Import coverage is incomplete";
  return (
    <div
      className={`comparison-coverage ${ready ? "is-covered" : ""}`}
      role="status"
    >
      <div className="comparison-coverage-heading">
        {loading ? (
          <LoaderCircle size={15} aria-hidden="true" />
        ) : ready ? (
          <ShieldCheck size={15} aria-hidden="true" />
        ) : (
          <ShieldAlert size={15} aria-hidden="true" />
        )}
        <strong>{title}</strong>
        {error ? (
          <button className="text-button" onClick={onRetry}>
            Retry
          </button>
        ) : (
          mode === "live" &&
          !loading &&
          !ready && (
            <button
              className="text-button"
              onClick={() => onImportMonth(month)}
            >
              Open imports
            </button>
          )
        )}
      </div>
      <p>
        {mode === "demo"
          ? "The demo has sample records, not a verified previous-month baseline."
          : error
            ? error
            : loading
              ? "Checking the saved scan history for each inbox."
              : ready
                ? "This covers matching payment-alert emails, not a complete bank statement. Manual and CSV records are included as recorded."
                : "Finish monthly scans for both periods before interpreting a change. Existing payments alone do not establish complete coverage."}
      </p>
      {coverage?.unknownInbox && (
        <p>
          Some imported payments have no identifiable inbox. Their coverage
          cannot be verified.
        </p>
      )}
      {coverage?.recordsOnly && mode === "live" && (
        <p>Coverage is not tracked for manual or CSV-only history.</p>
      )}
      {coverage && coverage.checks.length > 0 && (
        <details>
          <summary>See coverage by inbox</summary>
          <ul>
            {coverage.checks.map((check) => (
              <li key={`${check.email}:${check.month}`}>
                <span>
                  <strong>{check.email}</strong>
                  <small>
                    {monthLabel(check.month)} ·{" "}
                    {check.status === "scanned"
                      ? "Covers comparison dates"
                      : check.status === "partial"
                        ? "Partial or interrupted scan"
                        : "No tracked monthly scan"}
                    {check.before
                      ? ` · Last scan through ${new Date(Date.parse(check.before) - 1).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST`
                      : ""}
                  </small>
                </span>
                {check.status !== "scanned" && (
                  <button
                    className="text-button"
                    onClick={() => onImportMonth(check.month)}
                  >
                    Import month
                  </button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
