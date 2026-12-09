import { browserDb } from "@/lib/supabase";
import type { DuplicateUpdate } from "@/types/duplicate-review";

export async function saveDuplicateUpdate(update: DuplicateUpdate) {
  const { error } = await browserDb().rpc("apply_duplicate_review", {
    p_before_first: update.before[0],
    p_before_second: update.before[1],
    p_after_first: update.after[0],
    p_after_second: update.after[1],
  });
  if (error) throw error;
}
