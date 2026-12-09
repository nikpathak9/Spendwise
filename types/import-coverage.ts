export const PAYMENT_SCAN_QUERY_VERSION = 1;
export type MonthScan = {
  user_id: string;
  inbox_email: string;
  month: string;
  connection_id: string;
  scan_id: string;
  query_version: number;
  started_at: string;
  scan_before: string;
  next_page_token: string | null;
  status: "scanning" | "failed" | "complete";
  checked_count: number;
  last_completed_at: string | null;
  completed_before: string | null;
  completed_query_version: number | null;
};
export type InboxMonthCoverage = Pick<
  MonthScan,
  | "inbox_email"
  | "month"
  | "started_at"
  | "scan_before"
  | "status"
  | "checked_count"
  | "last_completed_at"
  | "completed_before"
  | "completed_query_version"
>;
export type ImportCoverageSnapshot = {
  inboxes: { id: string; email: string }[];
  months: InboxMonthCoverage[];
};
