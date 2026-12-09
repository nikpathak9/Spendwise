import { test } from "node:test";
import assert from "node:assert/strict";
import {
  runAutoSyncBatch,
  readAutoCursor,
  ExpiredGmailHistory,
  type AutoSyncMailbox,
} from "../lib/gmail/auto-sync-engine";
import { AutoSyncScheduler } from "../lib/gmail/auto-sync-scheduler";
import type { GmailAutoSyncResult } from "../types/gmail-auto-sync";
import {
  dailySyncDue,
  nextDailySync,
  checkpointDue,
} from "../lib/gmail/daily-sync";

function mailbox(overrides: Partial<AutoSyncMailbox> = {}): AutoSyncMailbox {
  return {
    profile: async () => "100",
    candidates: async () => ({ ids: ["new"] }),
    history: async () => ({ ids: [], historyId: "200" }),
    importMessage: async () => "automatic",
    ...overrides,
  };
}
test("first automatic scan captures history before scanning and freezes recoverable bounds", async () => {
  const calls: string[] = [];
  const result = await runAutoSyncBatch(
    {},
    mailbox({
      profile: async () => {
        calls.push("profile");
        return "900719925474099399";
      },
      candidates: async (job) => {
        calls.push("list");
        assert.equal(job.baseline, "900719925474099399");
        return { ids: ["a", "a"], nextPage: "page2" };
      },
    }),
    1800000000000,
  );
  assert.deepEqual(calls, ["profile", "list"]);
  assert.equal(result.imported, 1);
  assert.equal(result.hasMore, true);
  const second = await runAutoSyncBatch(
    result.cursor,
    mailbox({
      profile: async () => {
        throw Error("must reuse baseline");
      },
      candidates: async (job) => {
        assert.equal(job.page, "page2");
        assert.equal(job.before, 1800000001);
        return { ids: [] };
      },
    }),
    1800999999999,
  );
  assert.deepEqual(second.cursor, { historyId: "900719925474099399" });
});
test("history advances only after every page and every message has been processed", async () => {
  const ids = Array.from({ length: 20 }, (_, i) => String(i));
  const first = await runAutoSyncBatch(
    { historyId: "100" },
    mailbox({
      history: async () => ({ ids, historyId: "300", nextPage: "page2" }),
    }),
  );
  assert.equal(first.checked, 15);
  assert.equal(first.cursor.historyId, "100");
  assert.equal(first.cursor.pending?.ids.length, 5);
  const second = await runAutoSyncBatch(
    first.cursor,
    mailbox({
      history: async () => {
        throw Error("pending IDs must drain first");
      },
    }),
  );
  assert.equal(second.checked, 5);
  assert.deepEqual(second.cursor, { historyId: "100", historyPage: "page2" });
  const final = await runAutoSyncBatch(
    second.cursor,
    mailbox({
      history: async (start, page) => {
        assert.equal(start, "100");
        assert.equal(page, "page2");
        return { ids: [], historyId: "400" };
      },
    }),
  );
  assert.deepEqual(final.cursor, { historyId: "400" });
});
test("expired Gmail history triggers bounded recovery; non-404 errors do not discard the cursor", async () => {
  const saved = { historyId: "100" };
  const result = await runAutoSyncBatch(
    saved,
    mailbox({
      history: async () => {
        throw new ExpiredGmailHistory();
      },
    }),
  );
  assert.equal(result.imported, 1);
  await assert.rejects(
    runAutoSyncBatch(
      saved,
      mailbox({
        history: async () => {
          throw Error("quota");
        },
        profile: async () => {
          throw Error("must not reset on quota");
        },
      }),
    ),
    /quota/,
  );
  assert.deepEqual(saved, { historyId: "100" });
});
test("partial import failures preserve the original cursor for idempotent replay", async () => {
  const saved = { historyId: "100" };
  const inserted = new Set<string>();
  let fail = true;
  const box = mailbox({
    history: async () => ({ ids: ["a", "b"], historyId: "200" }),
    importMessage: async (id) => {
      if (id === "b" && fail) throw Error("temporary");
      if (inserted.has(id)) return "skipped";
      inserted.add(id);
      return "automatic";
    },
  });
  await assert.rejects(runAutoSyncBatch(saved, box), /temporary/);
  assert.deepEqual(saved, { historyId: "100" });
  fail = false;
  const result = await runAutoSyncBatch(saved, box);
  assert.equal(result.imported, 1);
  assert.equal(inserted.size, 2);
  assert.equal(result.cursor.historyId, "200");
});
test("malformed saved cursors recover safely, and stalled pagination does not loop", async () => {
  assert.deepEqual(readAutoCursor({ historyId: 123 }), {});
  assert.deepEqual(readAutoCursor({ historyId: "100", extra: "discard" }), {
    historyId: "100",
  });
  await assert.rejects(
    runAutoSyncBatch(
      { historyId: "100", historyPage: "same" },
      mailbox({
        history: async () => ({ ids: [], historyId: "200", nextPage: "same" }),
      }),
    ),
    /advance/,
  );
});
const success: GmailAutoSyncResult = {
  checked: 0,
  imported: 0,
  cardDetailsUpdated: 0,
  hasMore: false,
  lastChecked: "2026-12-09T00:00:00Z",
};
test("scheduler pauses offline/hidden, avoids overlapping requests and resumes without a busy loop", async () => {
  let allowed = false,
    now = 0,
    calls = 0;
  let finish: ((value: GmailAutoSyncResult) => void) | undefined;
  const loop = new AutoSyncScheduler({
    now: () => now,
    canRun: () => allowed,
    sync: async () => {
      calls++;
      return new Promise((resolve) => {
        finish = resolve;
      });
    },
    changed: async () => {},
    status: () => {},
  });
  await loop.tick(["one"]);
  assert.equal(calls, 0);
  allowed = true;
  const running = loop.tick(["one"]);
  await loop.tick(["one"]);
  assert.equal(calls, 1);
  finish!(success);
  await running;
  await loop.tick(["one"]);
  assert.equal(calls, 1);
  now = nextDailySync(now);
  const again = loop.tick(["one"]);
  finish!(success);
  await again;
  assert.equal(calls, 2);
});
test("a failed daily check waits until the next India day without blocking other inboxes", async () => {
  let now = 0;
  const calls: string[] = [];
  const loop = new AutoSyncScheduler({
    now: () => now,
    canRun: () => true,
    sync: async (id) => {
      calls.push(id);
      if (id === "bad") throw Error("Reconnect inbox");
      return success;
    },
    changed: async () => {},
    status: () => {},
  });
  await loop.tick(["bad", "good"]);
  await loop.tick(["bad", "good"]);
  assert.deepEqual(calls, ["bad", "good"]);
  now = 3600000;
  await loop.tick(["bad", "good"]);
  await loop.tick(["bad", "good"]);
  assert.deepEqual(calls, ["bad", "good"]);
  now = nextDailySync(now);
  await loop.tick(["bad", "good"]);
  await loop.tick(["bad", "good"]);
  assert.deepEqual(calls, ["bad", "good", "bad", "good"]);
});
test("daily scheduling uses Indian calendar boundaries rather than a rolling 24 hours", () => {
  const beforeMidnight = Date.parse("2026-12-09T18:29:59Z");
  const midnight = Date.parse("2026-12-09T18:30:00Z");
  assert.equal(nextDailySync(beforeMidnight), midnight);
  assert.equal(dailySyncDue("2026-12-09T18:29:00Z", beforeMidnight), midnight);
  assert.equal(dailySyncDue("2026-12-09T18:29:00Z", midnight), midnight);
  assert.equal(dailySyncDue("invalid", beforeMidnight), beforeMidnight);
});
test("reloading an already-checked inbox starts no API call, but incomplete jobs resume", async () => {
  let now = Date.parse("2026-12-09T12:00:00Z");
  const calls: string[] = [];
  const loop = new AutoSyncScheduler({
    now: () => now,
    canRun: () => true,
    checkpoint: (id) => ({
      attemptedAt: "2026-12-09T01:00:00Z",
      lastChecked: "2026-12-09T01:00:00Z",
      pending: id === "pending",
    }),
    sync: async (id) => {
      calls.push(id);
      return { ...success, lastChecked: new Date(now).toISOString() };
    },
    changed: async () => {},
    status: () => {},
  });
  await loop.tick(["checked", "pending"]);
  assert.deepEqual(calls, ["pending"]);
  now += 3600000;
  await loop.tick(["checked", "pending"]);
  assert.deepEqual(calls, ["pending"]);
  now = nextDailySync(now);
  await loop.tick(["checked", "pending"]);
  assert.deepEqual(calls, ["pending", "checked"]);
});
test("daily catch-up drains pages within one job, then performs no repeated checks that day", async () => {
  let now = Date.parse("2026-12-09T12:00:00Z"),
    calls = 0;
  const loop = new AutoSyncScheduler({
    now: () => now,
    canRun: () => true,
    sync: async () => ({
      ...success,
      lastChecked: new Date(now).toISOString(),
      hasMore: ++calls === 1,
    }),
    changed: async () => {},
    status: () => {},
  });
  await loop.tick(["one"]);
  now += 14000;
  await loop.tick(["one"]);
  assert.equal(calls, 1);
  now += 1000;
  await loop.tick(["one"]);
  assert.equal(calls, 2);
  now += 3600000;
  await loop.tick(["one"]);
  assert.equal(calls, 2);
});
test("failed daily job checkpoints survive reload without repeated database/API attempts", () => {
  const now = Date.parse("2026-12-09T12:00:00Z");
  const tomorrow = nextDailySync(now);
  assert.equal(
    checkpointDue(
      { pending: true, retryAfter: new Date(tomorrow).toISOString() },
      now,
    ),
    tomorrow,
  );
});
test("disposing after logout prevents late UI updates and refreshes", async () => {
  let finish: ((value: GmailAutoSyncResult) => void) | undefined;
  let updates = 0,
    refreshes = 0;
  const loop = new AutoSyncScheduler({
    now: () => 0,
    canRun: () => true,
    sync: async () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
    changed: async () => {
      refreshes++;
    },
    status: () => {
      updates++;
    },
  });
  const running = loop.tick(["one"]);
  loop.dispose();
  finish!({ ...success, imported: 1 });
  await running;
  assert.equal(updates, 1);
  assert.equal(refreshes, 0);
});
