import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fetchWorkspace,
  saveMerchantRules,
} from "../services/workspace-repository";
import { saveAccountRegistry } from "../services/account-registry";
import { saveBudgetChange } from "../services/budgets";
import { changeBudget, removeBudget } from "../lib/expenses/budgets";
import { createDemoSnapshot } from "../lib/expenses/demo-storage";
import { defaultBudgets } from "../lib/domain";

test("real accounts have no preset budgets, while saved empty/custom budgets are respected", async () => {
  for (const preferences of [
    null,
    { budgets: [], rules: [], payment_sources: [] },
    {
      budgets: [{ category: "Travel", limit: 123400 }],
      rules: [],
      payment_sources: [],
    },
  ]) {
    const db = {
      from: (table: string) => ({
        select: () => ({
          eq: () => {
            if (table === "preferences")
              return {
                maybeSingle: async () => ({ data: preferences, error: null }),
              };
            return {
              order: () => ({
                order: () => ({
                  range: async () => ({ data: [], error: null }),
                }),
              }),
            };
          },
        }),
      }),
    };
    const result = await fetchWorkspace(
      "owner",
      db as unknown as Parameters<typeof fetchWorkspace>[1],
    );
    assert.deepEqual(result.budgets, preferences?.budgets || []);
  }
});
test("setting up a bank or card profile does not silently create demo budgets", async () => {
  let initial: Record<string, unknown> = {};
  const query = {
    eq: () => query,
    is: () => query,
    select: () => ({
      maybeSingle: async () => ({
        data: { account_registry: [], account_registry_version: 1 },
        error: null,
      }),
    }),
  };
  const db = {
    from: () => ({
      upsert: async (value: Record<string, unknown>) => {
        initial = value;
        return { error: null };
      },
      update: () => query,
    }),
  };
  await saveAccountRegistry(
    "owner",
    { accounts: [], initialized: false, version: 0 },
    [],
    db as unknown as Parameters<typeof saveAccountRegistry>[3],
  );
  assert.deepEqual(initial, { user_id: "owner" });
});
test("demo mode preserves its existing sample budgets", () => {
  assert.deepEqual(createDemoSnapshot().budgets, defaultBudgets);
});
test("saving merchant rules cannot resurrect removed budget limits", async () => {
  let updated: Record<string, unknown> = {};
  const query = {
    eq: () => query,
    select: () => ({
      maybeSingle: async () => ({ data: { user_id: "owner" }, error: null }),
    }),
  };
  const db = {
    from: () => ({
      upsert: async () => ({ error: null }),
      update: (value: Record<string, unknown>) => {
        updated = value;
        return query;
      },
    }),
  };
  await saveMerchantRules(
    "owner",
    [],
    [{ merchant: "Shop", category: "Shopping" }],
    db as unknown as Parameters<typeof saveMerchantRules>[3],
  );
  assert.deepEqual(updated, {
    rules: [{ merchant: "Shop", category: "Shopping" }],
  });
});
test("budgets are explicit, removable, and stale editors cannot replace newer limits", () => {
  const original = { category: "Groceries", limit: 800000 };
  const other = { category: "Travel", limit: 100000 };
  assert.deepEqual(changeBudget([], "Groceries", 800000), [original]);
  assert.deepEqual(removeBudget([original, other], original), [other]);
  assert.deepEqual(removeBudget([original], original), []);
  assert.throws(
    () => removeBudget([{ ...original, limit: 900000 }], original),
    /changed/,
  );
  assert.throws(
    () => changeBudget([original, other], "Travel", 200000, original),
    /already has/,
  );
  assert.throws(() => changeBudget([], "Groceries", 0), /positive/);
});
test("budget saves update only owner budgets and reject stale snapshots", async () => {
  const stored = {
    budgets: [{ category: "Groceries", limit: 800000 }],
    rules: [{ merchant: "Shop", category: "Shopping" }],
    account_registry: [{ id: "card" }],
  };
  const before = structuredClone(stored);
  let filters: Record<string, unknown> = {};
  let update: Record<string, unknown> = {};
  const query = {
    eq: (key: string, value: unknown) => {
      filters[key] = value;
      return query;
    },
    select: () => ({
      maybeSingle: async () => {
        const match =
          filters.user_id === "owner" &&
          filters.budgets === JSON.stringify(stored.budgets);
        if (match) stored.budgets = update.budgets as typeof stored.budgets;
        return { data: match ? { user_id: "owner" } : null, error: null };
      },
    }),
  };
  const db = {
    from: () => ({
      upsert: async () => ({ error: null }),
      update: (value: Record<string, unknown>) => {
        filters = {};
        update = value;
        return query;
      },
    }),
  };
  await saveBudgetChange(
    "owner",
    before.budgets,
    [],
    db as unknown as Parameters<typeof saveBudgetChange>[3],
  );
  assert.deepEqual(stored.budgets, []);
  assert.deepEqual(stored.rules, before.rules);
  assert.deepEqual(stored.account_registry, before.account_registry);
  await assert.rejects(
    saveBudgetChange(
      "owner",
      before.budgets,
      [],
      db as unknown as Parameters<typeof saveBudgetChange>[3],
    ),
    /changed in another/,
  );
});
