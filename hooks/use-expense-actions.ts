"use client";
import type { Dispatch, SetStateAction } from "react";
import { duplicateOf, type Transaction } from "@/lib/domain";
import { createDemoSnapshot } from "@/lib/expenses/demo-storage";
import {
  insertTransactions,
  removeTransaction,
  saveMerchantRules,
  upsertTransaction,
} from "@/services/workspace-repository";
import type {
  Notify,
  WorkspaceSnapshot,
  WorkspaceUser,
} from "@/types/workspace";
import type { RunAction } from "./use-async-action";

export function useExpenseActions({
  user,
  snapshot,
  setSnapshot,
  run,
  notify,
}: {
  user: WorkspaceUser | null;
  snapshot: WorkspaceSnapshot;
  setSnapshot: Dispatch<SetStateAction<WorkspaceSnapshot>>;
  run: RunAction;
  notify: Notify;
}) {
  async function saveTransaction(transaction: Transaction, remember = false) {
    return run(async () => {
      if (
        duplicateOf(
          transaction,
          snapshot.items.filter((item) => item.id !== transaction.id),
        )
      )
        throw new Error(
          "A transaction with this reference and amount already exists.",
        );
      const nextRules = remember
        ? [
            ...snapshot.rules.filter(
              (rule) =>
                rule.merchant.toLowerCase() !==
                transaction.merchant.toLowerCase(),
            ),
            { merchant: transaction.merchant, category: transaction.category },
          ]
        : snapshot.rules;
      if (user) await upsertTransaction(user.id, transaction);
      let rules = snapshot.rules;
      if (remember) {
        if (user) {
          try {
            await saveMerchantRules(user.id, snapshot.rules, nextRules);
            rules = nextRules;
          } catch {
            notify("Expense saved, but the merchant rule could not be saved.");
          }
        } else rules = nextRules;
      }
      setSnapshot((previous) => ({
        ...previous,
        items: [
          ...previous.items.filter((item) => item.id !== transaction.id),
          transaction,
        ],
        rules,
      }));
      notify("Transaction saved.");
    });
  }
  async function deleteTransaction(transaction: Transaction) {
    return run(async () => {
      if (
        transaction.duplicateMerge ||
        snapshot.items.some(
          (item) => item.duplicateMerge?.keptId === transaction.id,
        )
      )
        throw new Error(
          "Undo this payment's duplicate merges before deleting it.",
        );
      if (user) await removeTransaction(user.id, transaction.id);
      setSnapshot((previous) => ({
        ...previous,
        items: previous.items.filter((item) => item.id !== transaction.id),
      }));
      notify("Transaction deleted.");
    });
  }
  async function importTransactions(transactions: Transaction[]) {
    return run(async () => {
      const accepted: Transaction[] = [];
      let duplicates = 0;
      for (const transaction of transactions) {
        if (duplicateOf(transaction, [...snapshot.items, ...accepted]))
          duplicates++;
        else accepted.push(transaction);
      }
      if (user) await insertTransactions(user.id, accepted);
      setSnapshot((previous) => ({
        ...previous,
        items: [...previous.items, ...accepted],
      }));
      notify(
        `Imported ${accepted.length} transactions; skipped ${duplicates} reference-matched duplicates.`,
      );
    });
  }
  function resetDemo() {
    if (user) return;
    setSnapshot(createDemoSnapshot());
    notify("Demo workspace reset.");
  }
  return {
    saveTransaction,
    deleteTransaction,
    importTransactions,
    resetDemo,
  };
}
