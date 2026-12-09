import { test } from "node:test";
import assert from "node:assert/strict";
import {
  readImportCoverage,
  readMonthScan,
  saveMonthScan,
} from "../lib/gmail/import-coverage";
import {
  beginMonthScan,
  advanceMonthScan,
} from "../lib/gmail/month-scan-state";

function database(results: Record<string, { data: unknown; error?: unknown }>) {
  const operations: { table: string; action: string; values: unknown[] }[] = [];
  return {
    operations,
    db: {
      from(table: string) {
        const query = {
          select(...values: unknown[]) {
            operations.push({ table, action: "select", values });
            return query;
          },
          eq(...values: unknown[]) {
            operations.push({ table, action: "eq", values });
            return query;
          },
          in(...values: unknown[]) {
            operations.push({ table, action: "in", values });
            return query;
          },
          update(...values: unknown[]) {
            operations.push({ table, action: "update", values });
            return query;
          },
          maybeSingle() {
            return Promise.resolve(results[table]);
          },
          then(resolve: (value: unknown) => void) {
            return Promise.resolve(results[table]).then(resolve);
          },
        };
        return query;
      },
    },
  };
}
test("coverage reads apply owner filters to both tables and return no cursors or credentials", async () => {
  const mock = database({
    gmail_connections: {
      data: [
        {
          id: "one",
          email: "MAIL@example.test",
          refresh_token: "do-not-return",
        },
      ],
    },
    gmail_month_coverage: {
      data: [
        {
          inbox_email: "mail@example.test",
          month: "2026-12",
          status: "complete",
          checked_count: 0,
          scan_before: "2026-12-09T03:00:00Z",
          started_at: "2026-12-09T03:00:00Z",
          completed_before: "2026-12-09T03:00:00Z",
          completed_query_version: 1,
          last_completed_at: "2026-12-09T03:01:00Z",
          next_page_token: "private-cursor",
          scan_id: "private-run",
        },
      ],
    },
  });
  const result = await readImportCoverage(
    "owner",
    ["2026-12", "2026-11"],
    mock.db as never,
  );
  assert.equal(
    mock.operations.filter(
      (item) =>
        item.action === "eq" &&
        item.values[0] === "user_id" &&
        item.values[1] === "owner",
    ).length,
    2,
  );
  assert.deepEqual(result.inboxes, [{ id: "one", email: "mail@example.test" }]);
  assert.doesNotMatch(
    JSON.stringify(result),
    /private-cursor|private-run|do-not-return|refresh_token|next_page_token/,
  );
});
test("failed coverage reads remain unknown instead of reporting an empty completed history", async () => {
  const mock = database({
    gmail_connections: { data: [] },
    gmail_month_coverage: { data: null, error: new Error("unavailable") },
  });
  await assert.rejects(
    readImportCoverage("owner", ["2026-12"], mock.db as never),
    /could not be loaded/,
  );
});
test("scan reads and progress saves retain owner/inbox/month/run guards and reject stale writes", async () => {
  const scan = beginMonthScan(
    "owner",
    "mail@example.test",
    "connection",
    "2026-12",
    "run",
    new Date("2026-12-09T04:00:00Z"),
    null,
  );
  const mock = database({ gmail_month_coverage: { data: scan } });
  assert.equal(
    (
      await readMonthScan(
        mock.db as never,
        "owner",
        "MAIL@example.test",
        "2026-12",
      )
    )?.scan_id,
    "run",
  );
  const saved = database({ gmail_month_coverage: { data: null } });
  await assert.rejects(
    saveMonthScan(
      saved.db as never,
      scan,
      advanceMonthScan(scan, 0, null, new Date("2026-12-09T04:01:00Z")),
    ),
    /changed before progress/,
  );
  for (const [key, value] of [
    ["user_id", "owner"],
    ["inbox_email", "mail@example.test"],
    ["month", "2026-12"],
    ["scan_id", "run"],
    ["checked_count", 0],
  ])
    assert.ok(
      saved.operations.some(
        (item) =>
          item.action === "eq" &&
          item.values[0] === key &&
          item.values[1] === value,
      ),
    );
});
