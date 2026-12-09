import { test } from "node:test";
import assert from "node:assert/strict";
import {
  gmailMonthBounds,
  gmailMonthQuery,
  gmailMessageDate,
} from "../lib/gmail/search";
import { importGmailMessage } from "../lib/gmail/import-message";
import { parsePaymentEmail } from "../lib/parser";
import type { Transaction } from "../lib/domain";
import {
  gmailFailureCode,
  gmailFailureReason,
  readGmailWithRetry,
} from "../lib/gmail/import-error";

const subject = "A payment was made using your Credit Card";
const paymentBody =
  "Dear Customer, We would like to inform you that Rs. 408.00 has been debited from your HDFC Bank Credit Card ending 4328 towards ZEPTO on 13 Nov, 2026 at 22:14:59.";
test("incremental imports ignore spam and trash even when the text resembles a receipt", async () => {
  for (const label of ["SPAM", "TRASH"]) {
    const mock = importer([], paymentBody, "2026-11-13T16:45:00.000Z", [label]);
    assert.equal(await importGmailMessage(mock.input), "skipped");
    assert.equal(mock.rows.length, 0);
  }
});
type Row = { id: string; user_id: string; data: Transaction };
function importer(
  initial: Row[] = [],
  body = paymentBody,
  received = "2026-11-13T16:45:00.000Z",
  labelIds: string[] = [],
) {
  const rows = structuredClone(initial);
  let reads = 0;
  let concurrentEdit = false;
  const match = (row: Row, filters: [string, unknown][]) =>
    filters.every(([key, value]) => {
      if (key === "user_id") return row.user_id === value;
      if (key === "id") return row.id === value;
      if (key === "data")
        return JSON.stringify(row.data) === value && !concurrentEdit;
      return (
        row.data[key.replace("data->>", "") as keyof Transaction] === value
      );
    });
  const db = {
    from: () => ({
      select: () => {
        const filters: [string, unknown][] = [];
        const query = {
          eq(key: string, value: unknown) {
            filters.push([key, value]);
            return query;
          },
          async limit() {
            return {
              data: rows.filter((row) => match(row, filters)),
              error: null,
            };
          },
        };
        return query;
      },
      async insert(row: Row) {
        if (
          rows.some(
            (item) =>
              item.user_id === row.user_id &&
              item.data.messageId === row.data.messageId &&
              item.data.connectionId === row.data.connectionId,
          )
        )
          return { error: { code: "23505" } };
        rows.push(row);
        return { error: null };
      },
      update(value: { data: Transaction }) {
        const filters: [string, unknown][] = [];
        const query = {
          eq(key: string, expected: unknown) {
            filters.push([key, expected]);
            return query;
          },
          async select() {
            const found = rows.filter((row) => match(row, filters));
            for (const row of found) row.data = value.data;
            return { data: found.map((row) => ({ id: row.id })), error: null };
          },
        };
        return query;
      },
    }),
  };
  const gmail = {
    users: {
      messages: {
        async get({ id }: { id: string }) {
          reads++;
          return {
            data: {
              id,
              labelIds,
              internalDate: String(Date.parse(received)),
              payload: {
                mimeType: "text/plain",
                headers: [
                  { name: "Subject", value: subject },
                  {
                    name: "From",
                    value: "HDFC Bank <alerts@hdfcbank.bank.in>",
                  },
                ],
                body: { data: Buffer.from(body).toString("base64url") },
              },
            },
          };
        },
      },
    },
  };
  const input = {
    db: db as unknown as Parameters<typeof importGmailMessage>[0]["db"],
    gmail: gmail as unknown as Parameters<
      typeof importGmailMessage
    >[0]["gmail"],
    userId: "owner",
    connectionId: "inbox",
    inboxEmail: "owner@example.com",
    messageId: "alert",
    rules: [],
  };
  return {
    rows,
    input,
    reads: () => reads,
    stale: () => {
      concurrentEdit = true;
    },
  };
}

test("monthly searches cover the whole Indian calendar month independently of the 90-day cursor", () => {
  const bounds = gmailMonthBounds("2026-11", "2026-12");
  assert.equal(
    new Date(bounds.start * 1000).toISOString(),
    "2026-10-31T18:30:00.000Z",
  );
  assert.equal(
    new Date(bounds.end * 1000).toISOString(),
    "2026-11-30T18:30:00.000Z",
  );
  assert.equal(gmailMessageDate(String(bounds.start * 1000)), "2026-11-01");
  assert.equal(gmailMessageDate(String(bounds.end * 1000 - 1)), "2026-11-30");
  assert.equal(gmailMessageDate(String(bounds.end * 1000)), "2026-12-01");
  assert.doesNotMatch(gmailMonthQuery("2026-09", "2026-12"), /newer_than/);
  assert.match(gmailMonthQuery("2026-09", "2026-12"), /after:\d+ before:\d+/);
});
test("month validation handles leap years and December rollover and rejects invalid or future months", () => {
  const leap = gmailMonthBounds("2024-02", "2026-12");
  assert.equal((leap.end - leap.start) / 86400, 29);
  assert.equal(
    gmailMessageDate(String(gmailMonthBounds("2026-12", "2026-12").end * 1000)),
    "2027-01-01",
  );
  for (const month of ["2026-00", "2026-13", "2027-01", "invalid"])
    assert.throws(() => gmailMonthBounds(month, "2026-12"));
  assert.throws(() => gmailMessageDate("bad"));
});
test("older HDFC completed-card clauses extract the actual merchant and category", () => {
  const parsed = parsePaymentEmail(
    `${subject}\n${paymentBody}`,
    "2026-11-13",
    "old",
  ).transaction!;
  assert.equal(parsed.amount, 40800);
  assert.equal(parsed.merchant, "ZEPTO");
  assert.equal(parsed.category, "Groceries");
  assert.equal(parsed.review, false);
  assert.equal(parsed.cardType, "credit");
  const subscription = parsePaymentEmail(
    `${subject}\n${paymentBody.replace("ZEPTO", "OPENAI* CHATGPT CREDIT")}`,
    "2026-11-13",
    "subscription",
  ).transaction!;
  assert.equal(subscription.category, "Subscriptions");
});
test("monthly rescans recover a previously skipped card alert and do not import it twice", async () => {
  const fixture = importer();
  assert.equal(
    await importGmailMessage({ ...fixture.input, month: "2026-11" }),
    "automatic",
  );
  assert.equal(fixture.rows.length, 1);
  assert.equal(fixture.rows[0].data.receipt?.cardIdentity?.last4, "4328");
  assert.equal(fixture.rows[0].data.receipt?.cardIdentity?.issuer, "HDFC");
  assert.equal(fixture.rows[0].data.date, "2026-11-13");
  const again = await importGmailMessage({
    ...fixture.input,
    month: "2026-11",
  });
  assert.notEqual(again, "automatic");
  assert.notEqual(again, "review");
  assert.equal(fixture.rows.length, 1);
});
test("card enrichment during monthly rescans preserves user-confirmed financial fields", async () => {
  const existing: Transaction = {
    ...parsePaymentEmail(`${subject}\n${paymentBody}`, "2026-11-12", "existing")
      .transaction!,
    merchant: "My corrected merchant",
    category: "Other",
    review: false,
    reviewDecision: "user",
    messageId: "alert",
    connectionId: "inbox",
  };
  const fixture = importer([
    { id: existing.id, user_id: "owner", data: existing },
  ]);
  assert.equal(
    await importGmailMessage({ ...fixture.input, month: "2026-11" }),
    "card-details",
  );
  for (const key of [
    "amount",
    "date",
    "merchant",
    "category",
    "review",
    "reviewDecision",
    "kind",
  ] as const)
    assert.equal(fixture.rows[0].data[key], existing[key]);
  const stale = importer([
    { id: existing.id, user_id: "owner", data: existing },
  ]);
  stale.stale();
  assert.equal(
    await importGmailMessage({ ...stale.input, month: "2026-11" }),
    "skipped",
  );
  assert.deepEqual(stale.rows[0].data, existing);
});
test("excluded imports remain excluded and another owner's message cannot suppress an import", async () => {
  const existing = {
    ...parsePaymentEmail(`${subject}\n${paymentBody}`, "2026-11-13", "existing")
      .transaction!,
    messageId: "alert",
    connectionId: "inbox",
    importReview: {
      status: "excluded" as const,
      reason: "user-excluded" as const,
      checkedAt: "now",
    },
  };
  const excluded = importer([
    { id: existing.id, user_id: "owner", data: existing },
  ]);
  assert.equal(
    await importGmailMessage({ ...excluded.input, month: "2026-11" }),
    "skipped",
  );
  assert.equal(excluded.reads(), 0);
  const another = importer([
    { id: existing.id, user_id: "another-owner", data: existing },
  ]);
  assert.equal(
    await importGmailMessage({ ...another.input, month: "2026-11" }),
    "automatic",
  );
  assert.equal(another.rows.length, 2);
});
test("month boundary overlaps are rejected before inserting a payment into the wrong month", async () => {
  const fixture = importer([], paymentBody, "2026-10-31T18:29:59.000Z");
  assert.equal(
    await importGmailMessage({ ...fixture.input, month: "2026-11" }),
    "skipped",
  );
  assert.equal(fixture.rows.length, 0);
});

test("temporary Gmail failures retry but missing or invalid messages do not block an entire month", async () => {
  let calls = 0;
  const value = await readGmailWithRetry(async () => {
    if (++calls === 1) throw { code: 503 };
    return "ready";
  });
  assert.equal(value, "ready");
  assert.equal(calls, 2);
  const invalid = importer([], paymentBody, "invalid");
  assert.equal(
    await importGmailMessage({ ...invalid.input, month: "2026-11" }),
    "skipped",
  );
  assert.equal(invalid.rows.length, 0);
});

test("Gmail failure details expose only approved status codes, never arbitrary error content", () => {
  assert.equal(gmailFailureCode({ code: 503 }), "503");
  assert.equal(gmailFailureCode({ code: "ECONNRESET" }), "ECONNRESET");
  assert.equal(
    gmailFailureCode({ code: "private-token-or-email-content" }),
    "",
  );
  assert.equal(gmailFailureCode(new Error("private body")), "");
});

test("Gmail quota reasons retry with backoff while permission denials do not retry", async () => {
  const quota = {
    code: 403,
    response: {
      data: { error: { errors: [{ reason: "userRateLimitExceeded" }] } },
    },
  };
  assert.equal(gmailFailureReason(quota), "userRateLimitExceeded");
  assert.equal(
    gmailFailureReason({ errors: [{ reason: "private-email-body" }] }),
    "",
  );
  let calls = 0;
  assert.equal(
    await readGmailWithRetry(async () => {
      if (++calls === 1) throw quota;
      return "resumed";
    }),
    "resumed",
  );
  assert.equal(calls, 2);
  const denied = { code: 403, errors: [{ reason: "insufficientPermissions" }] };
  calls = 0;
  await assert.rejects(
    readGmailWithRetry(async () => {
      calls++;
      throw denied;
    }),
  );
  assert.equal(calls, 1);
});
