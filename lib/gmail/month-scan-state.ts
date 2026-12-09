import type { MonthScan } from "../../types/import-coverage";
import { PAYMENT_SCAN_QUERY_VERSION } from "../../types/import-coverage";
import { gmailMonthBounds, paymentCandidateQuery } from "./search";

export function beginMonthScan(
  owner: string,
  email: string,
  connection: string,
  month: string,
  scanId: string,
  now: Date,
  previous: MonthScan | null,
): MonthScan {
  if (
    previous &&
    (previous.user_id !== owner ||
      previous.inbox_email !== email.toLowerCase() ||
      previous.month !== month)
  )
    throw new Error("Monthly scan ownership does not match.");
  const currentMonth = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  }).format(now);
  const bounds = gmailMonthBounds(month, currentMonth);
  return {
    user_id: owner,
    inbox_email: email.toLowerCase(),
    connection_id: connection,
    month,
    scan_id: scanId,
    query_version: PAYMENT_SCAN_QUERY_VERSION,
    started_at: now.toISOString(),
    scan_before: new Date(
      Math.min(bounds.end, Math.floor(now.getTime() / 1000)) * 1000,
    ).toISOString(),
    next_page_token: null,
    status: "scanning",
    checked_count: 0,
    last_completed_at: previous?.last_completed_at || null,
    completed_before: previous?.completed_before || null,
    completed_query_version: previous?.completed_query_version ?? null,
  };
}

export function continueMonthScan(
  scan: MonthScan | null,
  connection: string,
  scanId: string | undefined,
  pageToken: string,
): MonthScan {
  if (
    !scan ||
    scan.connection_id !== connection ||
    scan.scan_id !== scanId ||
    scan.status === "complete" ||
    scan.next_page_token !== pageToken ||
    scan.query_version !== PAYMENT_SCAN_QUERY_VERSION
  )
    throw new Error(
      "This monthly scan changed or expired. Reload the page and start the month again; saved payments are retained.",
    );
  return scan;
}

export function monthScanQuery(scan: MonthScan): string {
  const { start } = gmailMonthBounds(scan.month, "2099-12");
  return `after:${start - 1} before:${Math.floor(Date.parse(scan.scan_before) / 1000)} ${paymentCandidateQuery}`;
}

export function advanceMonthScan(
  scan: MonthScan,
  checked: number,
  nextPageToken: string | null,
  now: Date,
): MonthScan {
  if (
    scan.status === "complete" ||
    !Number.isSafeInteger(checked) ||
    checked < 0
  )
    throw new Error("Invalid monthly scan progress.");
  const next: MonthScan = {
    ...scan,
    checked_count: scan.checked_count + checked,
    next_page_token: nextPageToken,
    status: nextPageToken ? "scanning" : "complete",
  };
  if (!nextPageToken) {
    const keepPrevious =
      scan.completed_query_version === scan.query_version &&
      scan.completed_before &&
      Date.parse(scan.completed_before) > Date.parse(scan.scan_before);
    if (!keepPrevious) {
      next.completed_before = scan.scan_before;
      next.completed_query_version = scan.query_version;
      next.last_completed_at = now.toISOString();
    }
  }
  return next;
}
