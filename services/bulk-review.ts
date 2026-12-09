import { browserDb } from "@/lib/supabase";
import type { BulkReviewPlan } from "@/types/bulk-review";

export async function saveBulkReview(plan: BulkReviewPlan) {
  const { error } = await browserDb().rpc("apply_bulk_review", {
    p_changes: plan.changes,
  });
  if (error)
    throw new Error(
      error.message || "The selected payments could not be saved.",
    );
}
