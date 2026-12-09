import type { SpendingSummary } from "./spending";
export type SpendingWindow = {
  month: string;
  start: string;
  end: string;
  before: string;
};
export type ComparisonPeriods =
  | { kind: "unavailable"; reason: "future" | "first-day" | "invalid" }
  | {
      kind: "full" | "elapsed";
      current: SpendingWindow;
      previous: SpendingWindow;
    };
export type CategoryChange = {
  name: string;
  current: number;
  previous: number;
  change: number;
};
export type SpendingComparison = {
  current: SpendingSummary;
  previous: SpendingSummary;
  change: number;
  percent: number | null;
  categories: CategoryChange[];
};
export type CoverageCheck = {
  email: string;
  month: string;
  status: "scanned" | "partial" | "not-scanned";
  before: string | null;
};
export type ComparisonCoverage = {
  ready: boolean;
  checks: CoverageCheck[];
  unknownInbox: boolean;
  recordsOnly: boolean;
};
