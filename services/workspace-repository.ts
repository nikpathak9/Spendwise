import { browserDb } from "@/lib/supabase";
import type { Transaction, Rule } from "@/lib/domain";
import type { WorkspaceSnapshot } from "@/types/workspace";
import type { PaymentSourceRule } from "@/types/payment-source";

export async function fetchWorkspace(
  userId: string,
  db = browserDb(),
): Promise<WorkspaceSnapshot> {
  const items: Transaction[] = [];
  let offset = 0;
  while (true) {
    const { data, error } = await db
      .from("transactions")
      .select("data")
      .eq("user_id", userId)
      .order("created_at")
      .order("id")
      .range(offset, offset + 999);
    if (error) throw error;
    items.push(...(data || []).map((row) => row.data as Transaction));
    if ((data?.length || 0) < 1000) break;
    offset += 1000;
  }
  const { data: preferences, error } = await db
    .from("preferences")
    .select("budgets,rules,payment_sources")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return {
    items,
    budgets: preferences?.budgets || [],
    rules: preferences?.rules || [],
    paymentSources: preferences?.payment_sources || [],
  };
}
export async function upsertTransaction(
  userId: string,
  transaction: Transaction,
) {
  const { error } = await browserDb()
    .from("transactions")
    .upsert({ id: transaction.id, user_id: userId, data: transaction });
  if (error) throw error;
}
export async function removeTransaction(userId: string, id: string) {
  const { error } = await browserDb()
    .from("transactions")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw error;
}
export async function insertTransactions(userId: string, items: Transaction[]) {
  if (!items.length) return;
  const { error } = await browserDb()
    .from("transactions")
    .insert(
      items.map((transaction) => ({
        id: transaction.id,
        user_id: userId,
        data: transaction,
      })),
    );
  if (error) throw error;
}
export async function saveMerchantRules(
  userId: string,
  before: Rule[],
  rules: Rule[],
  db = browserDb(),
) {
  const { error: initialError } = await db
    .from("preferences")
    .upsert(
      { user_id: userId },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
  if (initialError) throw initialError;
  const { data, error } = await db
    .from("preferences")
    .update({ rules })
    .eq("user_id", userId)
    .eq("rules", JSON.stringify(before))
    .select("user_id")
    .maybeSingle();
  if (error) throw error;
  if (!data)
    throw new Error(
      "Your merchant rules changed in another window. Reload before saving the rule again.",
    );
}
export async function savePaymentSourceRules(
  userId: string,
  paymentSources: PaymentSourceRule[],
  initialPreferences: Pick<WorkspaceSnapshot, "budgets" | "rules">,
) {
  const db = browserDb();
  // Create a first preference row without replacing existing budgets or rules.
  const { error: initialError } = await db
    .from("preferences")
    .upsert(
      { user_id: userId, ...initialPreferences },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
  if (initialError) throw initialError;
  const { error } = await db
    .from("preferences")
    .update({ payment_sources: paymentSources })
    .eq("user_id", userId);
  if (error) throw error;
}
