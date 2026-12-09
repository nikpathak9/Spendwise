"use client";
import { useRef, type Dispatch, type SetStateAction } from "react";
import type { Transaction } from "@/lib/domain";
import type {
  Notify,
  WorkspaceSnapshot,
  WorkspaceUser,
} from "@/types/workspace";
import type { BulkReviewPlan } from "@/types/bulk-review";
import { applyBulkReviewPlan } from "@/lib/expenses/bulk-review";
import { saveBulkReview } from "@/services/bulk-review";
import type { RunAction } from "./use-async-action";

export function useBulkReviewActions(
  user: WorkspaceUser | null,
  items: Transaction[],
  setSnapshot: Dispatch<SetStateAction<WorkspaceSnapshot>>,
  reload: () => Promise<void>,
  run: RunAction,
  notify: Notify,
) {
  const ownerRef = useRef(user?.id || "demo");
  ownerRef.current = user?.id || "demo";
  return async (plan: BulkReviewPlan, owner: string) =>
    run(async () => {
      if (owner !== (user?.id || "demo"))
        throw new Error(
          "Your account changed. Close the preview and select again.",
        );
      if (!plan.changes.length)
        throw new Error("There are no changes to apply.");
      applyBulkReviewPlan(items, plan);
      if (user) {
        try {
          await saveBulkReview(plan);
        } catch (error) {
          try {
            await reload();
          } catch {
            /* Keep the original save error visible. */
          }
          throw error;
        }
      }
      if (ownerRef.current !== owner) return;
      const changed = new Map(
        plan.changes.map((change) => [change.before.id, change]),
      );
      setSnapshot((previous) => ({
        ...previous,
        items: previous.items.map((item) => {
          const change = changed.get(item.id);
          return change &&
            JSON.stringify(change.before) === JSON.stringify(item)
            ? change.after
            : item;
        }),
      }));
      let refreshFailed = false;
      if (user) {
        try {
          await reload();
        } catch {
          refreshFailed = true;
        }
      }
      if (ownerRef.current !== owner) return;
      const confirmed = plan.changes.filter(
        (change) => !change.after.review,
      ).length;
      notify(
        `Updated ${plan.changes.length} payments. ${confirmed} confirmed; ${plan.changes.length - confirmed} remain in Review.${refreshFailed ? " Reload the page if other dashboard data has not refreshed." : ""}`,
      );
    });
}
