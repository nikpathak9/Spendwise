"use client";
import { useMemo, type Dispatch, type SetStateAction } from "react";
import type { Transaction } from "@/lib/domain";
import type { DuplicateUpdate } from "@/types/duplicate-review";
import type {
  Notify,
  WorkspaceSnapshot,
  WorkspaceUser,
} from "@/types/workspace";
import {
  findDuplicateCandidates,
  keptSeparate,
  keepDuplicatePair,
  mergeDuplicatePair,
  undoDuplicateMerge,
  reopenDuplicatePair,
} from "@/lib/expenses/duplicates";
import { saveDuplicateUpdate } from "@/services/duplicate-review";
import type { RunAction } from "./use-async-action";

export function useDuplicateReview(
  user: WorkspaceUser | null,
  items: Transaction[],
  setSnapshot: Dispatch<SetStateAction<WorkspaceSnapshot>>,
  reload: () => Promise<void>,
  run: RunAction,
  notify: Notify,
) {
  const candidates = useMemo(() => findDuplicateCandidates(items), [items]);
  const kept = useMemo(
    () =>
      findDuplicateCandidates(items, true).filter((pair) =>
        keptSeparate(pair.first, pair.second),
      ),
    [items],
  );
  const merged = useMemo(
    () =>
      items
        .filter((item) => item.duplicateMerge)
        .sort((a, b) =>
          b.duplicateMerge!.mergedAt.localeCompare(a.duplicateMerge!.mergedAt),
        ),
    [items],
  );
  async function apply(plan: () => DuplicateUpdate, message: string) {
    return run(async () => {
      const update = plan();
      if (user) {
        try {
          await saveDuplicateUpdate(update);
        } catch (error) {
          await reload();
          throw error;
        }
      }
      const changed = new Map(update.after.map((item) => [item.id, item]));
      setSnapshot((previous) => ({
        ...previous,
        items: previous.items.map((item) => changed.get(item.id) || item),
      }));
      notify(message);
    });
  }
  return {
    candidates,
    kept,
    merged,
    keepBoth: (first: Transaction, second: Transaction) =>
      apply(
        () => keepDuplicatePair(first, second, new Date().toISOString()),
        "Kept both payments. This pair will stay separate unless its payment details change.",
      ),
    merge: (first: Transaction, second: Transaction, category: string) =>
      apply(
        () =>
          mergeDuplicatePair(first, second, category, new Date().toISOString()),
        "Payments merged. One payment is counted; both original records are preserved. Undo is available in Duplicates.",
      ),
    reopen: (first: Transaction, second: Transaction) =>
      apply(
        () => reopenDuplicatePair(first, second),
        "Pair returned to duplicate review.",
      ),
    undo: (removed: Transaction) =>
      apply(() => {
        const retained = items.find(
          (item) => item.id === removed.duplicateMerge?.keptId,
        );
        if (!retained)
          throw new Error(
            "The retained payment is missing. Restore it before undoing this merge.",
          );
        return undoDuplicateMerge(retained, removed);
      }, "Merge undone. The separate payment is restored; subsequent edits and exclusions are preserved."),
  };
}
