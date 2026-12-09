"use client";
import { useRef, type Dispatch, type SetStateAction } from "react";
import type { Budget } from "@/lib/domain";
import type {
  WorkspaceSnapshot,
  WorkspaceUser,
  Notify,
} from "@/types/workspace";
import { changeBudget, removeBudget } from "@/lib/expenses/budgets";
import { saveBudgetChange } from "@/services/budgets";
import type { RunAction } from "./use-async-action";
export function useBudgetActions(
  user: WorkspaceUser | null,
  budgets: Budget[],
  setSnapshot: Dispatch<SetStateAction<WorkspaceSnapshot>>,
  reload: () => Promise<void>,
  run: RunAction,
  notify: Notify,
) {
  const owner = user?.id || "demo";
  const currentOwner = useRef(owner);
  currentOwner.current = owner;
  function apply(next: () => Budget[], message: string) {
    return run(async () => {
      const changed = next();
      if (user) {
        try {
          await saveBudgetChange(user.id, budgets, changed);
        } catch (error) {
          try {
            await reload();
          } catch {}
          throw error;
        }
      }
      if (currentOwner.current !== owner) return;
      setSnapshot((previous) => ({ ...previous, budgets: changed }));
      notify(message);
    });
  }
  return {
    save: (category: string, limit: number, original?: Budget) =>
      apply(
        () => changeBudget(budgets, category, limit, original),
        "Budget saved.",
      ),
    remove: (original: Budget) =>
      apply(
        () => removeBudget(budgets, original),
        "Budget removed. Spending is still tracked.",
      ),
    clear: (expected: Budget[]) =>
      apply(() => {
        if (JSON.stringify(expected) !== JSON.stringify(budgets))
          throw new Error(
            "Your budgets changed. Review the current limits before clearing them.",
          );
        return [];
      }, "All budget limits removed. Spending is still tracked."),
  };
}
