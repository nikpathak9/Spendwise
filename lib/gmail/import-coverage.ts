import { adminDb } from "../server";
import type {
  ImportCoverageSnapshot,
  InboxMonthCoverage,
  MonthScan,
} from "../../types/import-coverage";
import { GmailImportError } from "./import-error";

const coverageFields =
  "inbox_email,month,started_at,scan_before,status,checked_count,last_completed_at,completed_before,completed_query_version";

export async function readImportCoverage(
  owner: string,
  months: string[],
  db = adminDb(),
): Promise<ImportCoverageSnapshot> {
  const [connections, scans] = await Promise.all([
    db.from("gmail_connections").select("id,email").eq("user_id", owner),
    db
      .from("gmail_month_coverage")
      .select(coverageFields)
      .eq("user_id", owner)
      .in("month", months),
  ]);
  if (connections.error || scans.error)
    throw new Error(
      "Import coverage could not be loaded. Existing payments are still available.",
    );
  return {
    inboxes: (connections.data || []).map((item) => ({
      id: String(item.id),
      email: String(item.email).toLowerCase(),
    })),
    months: (scans.data || []).map(
      (item) =>
        ({
          inbox_email: item.inbox_email,
          month: item.month,
          started_at: item.started_at,
          scan_before: item.scan_before,
          status: item.status,
          checked_count: item.checked_count,
          last_completed_at: item.last_completed_at,
          completed_before: item.completed_before,
          completed_query_version: item.completed_query_version,
        }) as InboxMonthCoverage,
    ),
  };
}

export async function readMonthScan(
  db: ReturnType<typeof adminDb>,
  owner: string,
  email: string,
  month: string,
): Promise<MonthScan | null> {
  const { data, error } = await db
    .from("gmail_month_coverage")
    .select("*")
    .eq("user_id", owner)
    .eq("inbox_email", email.toLowerCase())
    .eq("month", month)
    .maybeSingle();
  if (error)
    throw new GmailImportError(
      "Monthly scan tracking is not available. Finish the database setup before importing a month.",
    );
  return data as MonthScan | null;
}

export async function startMonthScan(
  db: ReturnType<typeof adminDb>,
  scan: MonthScan,
) {
  const { error } = await db
    .from("gmail_month_coverage")
    .upsert(scan, { onConflict: "user_id,inbox_email,month" });
  if (error)
    throw new GmailImportError(
      "Could not record the start of this monthly scan. Please retry.",
    );
}

export async function saveMonthScan(
  db: ReturnType<typeof adminDb>,
  before: MonthScan,
  after: MonthScan,
) {
  const { data, error } = await db
    .from("gmail_month_coverage")
    .update(after)
    .eq("user_id", before.user_id)
    .eq("inbox_email", before.inbox_email)
    .eq("month", before.month)
    .eq("scan_id", before.scan_id)
    .eq("checked_count", before.checked_count)
    .select("scan_id")
    .maybeSingle();
  if (error || !data)
    throw new GmailImportError(
      "This monthly scan changed before progress could be saved. Reload and rescan; saved payments are retained.",
    );
}

export async function failMonthScan(
  db: ReturnType<typeof adminDb>,
  scan: MonthScan,
) {
  await db
    .from("gmail_month_coverage")
    .update({ status: "failed" })
    .eq("user_id", scan.user_id)
    .eq("inbox_email", scan.inbox_email)
    .eq("month", scan.month)
    .eq("scan_id", scan.scan_id)
    .eq("checked_count", scan.checked_count)
    .neq("status", "complete");
}
