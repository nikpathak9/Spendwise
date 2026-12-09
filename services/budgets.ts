import { browserDb } from "@/lib/supabase";
import type { Budget } from "@/lib/domain";
export async function saveBudgetChange(
  owner: string,
  before: Budget[],
  after: Budget[],
  db = browserDb(),
) {
  const { error: initialError } = await db
    .from("preferences")
    .upsert(
      { user_id: owner },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
  if (initialError) throw new Error("Could not prepare your budget settings.");
  const { data, error } = await db
    .from("preferences")
    .update({ budgets: after })
    .eq("user_id", owner)
    .eq("budgets", JSON.stringify(before))
    .select("user_id")
    .maybeSingle();
  if (error) throw new Error("Could not save your budgets. Please retry.");
  if (!data)
    throw new Error(
      "Your budgets changed in another window. Reload before trying again.",
    );
}
