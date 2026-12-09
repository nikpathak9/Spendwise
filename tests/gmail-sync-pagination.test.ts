import { test } from "node:test";
import assert from "node:assert/strict";
import {
  gmailSyncMode,
  gmailSyncPageToken,
  gmailSyncProgress,
} from "../lib/gmail/sync-pagination";

test("latest payment scans ignore an older cursor without losing historical progress", () => {
  assert.equal(gmailSyncPageToken("latest", "october-page"), undefined);
  assert.equal(
    gmailSyncProgress("latest", "october-page", "december-next-page"),
    "october-page",
  );
  assert.equal(
    gmailSyncProgress("latest", "october-page", null),
    "october-page",
  );
});

test("first latest scan starts a resumable history when older emails exist", () => {
  assert.equal(gmailSyncPageToken("latest", null), undefined);
  assert.equal(gmailSyncProgress("latest", null, "next-page"), "next-page");
  assert.equal(gmailSyncProgress("latest", null, undefined), null);
});

test("older imports resume and advance the historical cursor to completion", () => {
  assert.equal(gmailSyncPageToken("history", "october-page"), "october-page");
  assert.equal(
    gmailSyncProgress("history", "october-page", "september-page"),
    "september-page",
  );
  assert.equal(gmailSyncProgress("history", "september-page", null), null);
});

test("sync defaults to new payments and rejects invalid modes", () => {
  assert.equal(gmailSyncMode(undefined), "latest");
  assert.equal(gmailSyncMode("latest"), "latest");
  assert.equal(gmailSyncMode("history"), "history");
  for (const value of [null, "all", {}, 1])
    assert.throws(
      () => gmailSyncMode(value),
      /latest payments or older emails/,
    );
});
