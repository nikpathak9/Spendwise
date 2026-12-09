import { test } from "node:test";
import assert from "node:assert/strict";
import {
  beginMonthScan,
  continueMonthScan,
  advanceMonthScan,
  monthScanQuery,
} from "../lib/gmail/month-scan-state";

const now = new Date("2026-12-09T04:00:00.765Z");
const begin = () =>
  beginMonthScan(
    "owner",
    "MAIL@example.test",
    "connection",
    "2026-12",
    "run-one",
    now,
    null,
  );
test("monthly scan freezes Indian month bounds and a second-precision snapshot cutoff", () => {
  const scan = begin();
  assert.equal(scan.inbox_email, "mail@example.test");
  assert.equal(scan.scan_before, "2026-12-09T04:00:00.000Z");
  assert.match(monthScanQuery(scan), /after:1796063399 before:1796788800/);
  assert.equal(scan.completed_before, null);
});
test("historical scans stop at Indian midnight after the month, regardless of when they run", () => {
  const scan = beginMonthScan(
    "owner",
    "mail@example.test",
    "connection",
    "2026-11",
    "run",
    now,
    null,
  );
  assert.equal(scan.scan_before, "2026-11-30T18:30:00.000Z");
  assert.throws(() =>
    beginMonthScan(
      "owner",
      "mail@example.test",
      "connection",
      "2027-01",
      "run",
      now,
      null,
    ),
  );
});
test("coverage is certified only after an entire successful pagination chain", () => {
  const first = advanceMonthScan(begin(), 15, "page-two", now);
  assert.equal(first.status, "scanning");
  assert.equal(first.completed_before, null);
  const resumed = continueMonthScan(first, "connection", "run-one", "page-two");
  const complete = advanceMonthScan(
    resumed,
    4,
    null,
    new Date("2026-12-09T04:02:00Z"),
  );
  assert.equal(complete.checked_count, 19);
  assert.equal(complete.completed_before, begin().scan_before);
  assert.equal(complete.status, "complete");
  assert.equal(complete.last_completed_at, "2026-12-09T04:02:00.000Z");
});
test("arbitrary cursors, stale runs and another connection cannot certify a final page", () => {
  const scan = advanceMonthScan(begin(), 15, "page-two", now);
  for (const [connection, id, token] of [
    ["other", "run-one", "page-two"],
    ["connection", "old", "page-two"],
    ["connection", "run-one", "page-three"],
    ["connection", undefined, "page-two"],
  ])
    assert.throws(() => continueMonthScan(scan, connection!, id, token!));
  assert.throws(() =>
    continueMonthScan(null, "connection", "run-one", "page-two"),
  );
  assert.throws(() =>
    continueMonthScan(
      advanceMonthScan(scan, 0, null, now),
      "connection",
      "run-one",
      "page-two",
    ),
  );
});
test("failed retries and a reconnect preserve already completed coverage", () => {
  const complete = advanceMonthScan(begin(), 0, null, now);
  const retry = beginMonthScan(
    "owner",
    "mail@example.test",
    "reconnected",
    "2026-12",
    "run-two",
    new Date("2026-12-10T03:00:00Z"),
    complete,
  );
  assert.equal(retry.completed_before, complete.completed_before);
  const failed = {
    ...advanceMonthScan(retry, 15, "next", now),
    status: "failed" as const,
  };
  assert.equal(failed.completed_before, complete.completed_before);
  assert.equal(
    continueMonthScan(failed, "reconnected", "run-two", "next").scan_before,
    retry.scan_before,
  );
  assert.equal(advanceMonthScan(failed, 0, null, now).checked_count, 15);
});
test("scan checkpoints cannot be copied between owners, inboxes or months", () => {
  const previous = begin();
  assert.throws(() =>
    beginMonthScan(
      "other",
      "mail@example.test",
      "connection",
      "2026-12",
      "run",
      now,
      previous,
    ),
  );
  assert.throws(() =>
    beginMonthScan(
      "owner",
      "other@example.test",
      "connection",
      "2026-12",
      "run",
      now,
      previous,
    ),
  );
  assert.throws(() =>
    beginMonthScan(
      "owner",
      "mail@example.test",
      "connection",
      "2026-11",
      "run",
      now,
      previous,
    ),
  );
});
