import { test } from "node:test";
import assert from "node:assert/strict";
import { monthlySummary, filterTransactions } from "../lib/expenses/selectors";
import {
  merchantBreakdown,
  merchantIdentity,
} from "../lib/expenses/merchant-summary";
import type { Transaction } from "../lib/domain";

const base: Transaction = {
  id: "one",
  amount: 10000,
  merchant: "Zepto",
  date: "2026-12-02",
  category: "Groceries",
  method: "UPI",
  kind: "expense",
  account: "Bank",
  source: "Gmail",
  review: false,
};
const aliases = [
  "zepto",
  "ZEPTO MARKETPLACE PRIVATE LIMITED",
  "KIRANAKART TECHNOLOGIES PVT LTD",
  "ZEPTONOW",
];

test("ten Zepto payments produce one merchant row and drill down to exactly those ten", () => {
  const zepto = Array.from({ length: 10 }, (_, index) => ({
    ...base,
    id: `zepto-${index}`,
    merchant: aliases[index % aliases.length],
    amount: (index + 1) * 10000,
  }));
  const items: Transaction[] = [
    ...zepto,
    { ...base, id: "blinkit", merchant: "Blinkit" },
    { ...base, id: "previous-month", date: "2026-11-30" },
    { ...base, id: "refund", kind: "refund" },
    { ...base, id: "income", kind: "income" },
    { ...base, id: "own-transfer", kind: "transfer" },
    {
      ...base,
      id: "excluded",
      importReview: {
        status: "excluded",
        reason: "promotion",
        checkedAt: "now",
      },
    },
  ];
  const summary = monthlySummary(items, [], "2026-12", "2026-12-08");
  const row = summary.merchants.find((merchant) => merchant.name === "Zepto")!;
  assert.equal(row.count, 10);
  assert.equal(row.value, 550000);
  assert.deepEqual(row.categories, ["Groceries"]);
  const selected = filterTransactions(items, {
    month: "2026-12",
    query: "",
    category: "All categories",
    method: "All methods",
    reviewOnly: false,
    merchantKey: row.key,
    expenseOnly: true,
  });
  assert.equal(selected.length, row.count);
  assert.deepEqual(
    new Set(selected.map((item) => item.id)),
    new Set(zepto.map((item) => item.id)),
  );
  assert.equal(
    selected.reduce((total, item) => total + item.amount, 0),
    row.value,
  );
});

test("category counts and drill-down match the category total", () => {
  const items = [
    base,
    { ...base, id: "two", merchant: "Blinkit", amount: 20000 },
    { ...base, id: "refund", kind: "refund" as const },
  ];
  const summary = monthlySummary(items, [], "2026-12", "2026-12-08");
  const category = summary.grouped[0];
  assert.deepEqual(category, { name: "Groceries", value: 30000, count: 2 });
  const selected = filterTransactions(items, {
    month: "2026-12",
    query: "",
    category: category.name,
    method: "All methods",
    reviewOnly: false,
    expenseOnly: true,
  });
  assert.equal(selected.length, category.count);
  assert.equal(
    selected.reduce((sum, item) => sum + item.amount, 0),
    category.value,
  );
});

test("merchant summaries retain custom categories and can span multiple categories", () => {
  const groups = merchantBreakdown([
    base,
    { ...base, id: "two", category: "Office supplies", review: true },
  ]);
  assert.equal(groups[0].count, 2);
  assert.deepEqual(groups[0].categories, ["Groceries", "Office supplies"]);
});

test("unknown recipients and distinct personal names are not merged into one merchant", () => {
  const items = [
    { ...base, id: "unknown-one", merchant: "Unknown recipient" },
    { ...base, id: "unknown-two", merchant: "Unknown recipient" },
    { ...base, id: "amit", merchant: "Amit Kumar" },
    { ...base, id: "sumit", merchant: "Sumit Kumar" },
  ];
  assert.equal(merchantBreakdown(items).length, 4);
  assert.notEqual(
    merchantIdentity(items[0]).key,
    merchantIdentity(items[1]).key,
  );
  assert.notEqual(
    merchantIdentity(items[2]).key,
    merchantIdentity(items[3]).key,
  );
});

test("merchant selection combines with month, category, payment method, and review filters", () => {
  const key = merchantIdentity(base).key;
  const items: Transaction[] = [
    base,
    { ...base, id: "card", method: "Card", review: true },
    {
      ...base,
      id: "other-category",
      method: "Card",
      category: "Office supplies",
      review: true,
    },
  ];
  assert.deepEqual(
    filterTransactions(items, {
      month: "2026-12",
      query: "",
      category: "Groceries",
      method: "Card",
      reviewOnly: true,
      merchantKey: key,
      expenseOnly: true,
    }).map((item) => item.id),
    ["card"],
  );
});

test("payment gateways are not automatically merged with shopping merchants", () => {
  assert.notEqual(
    merchantIdentity({ ...base, merchant: "Amazon" }).key,
    merchantIdentity({ ...base, merchant: "Amazon Pay" }).key,
  );
  assert.deepEqual(merchantBreakdown([]), []);
});
