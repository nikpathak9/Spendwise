import { browserDb } from "@/lib/supabase";
import {
  restoreImport,
  manuallyExcludeImport,
} from "@/lib/expenses/import-review";
import type { Transaction } from "@/lib/domain";
import type { PaymentReceipt } from "@/types/payment-receipt";

export async function auditGmailImports(
  connectionId: string,
  after?: string,
): Promise<{
  checked: number;
  excluded: number;
  unavailable: number;
  hasMore: boolean;
  cursor: string | null;
}> {
  const response = await fetch("/api/gmail/audit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ connectionId, after }),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error || "Could not check imported emails.");
  return result;
}

export async function restoreExcludedImport(
  userId: string,
  transaction: Transaction,
) {
  const { data, error } = await browserDb()
    .from("transactions")
    .update({ data: restoreImport(transaction) })
    .eq("id", transaction.id)
    .eq("user_id", userId)
    .eq("data", JSON.stringify(transaction))
    .select("id");
  if (error || !data?.length)
    throw new Error("This import changed. Refresh and try again.");
}

export async function excludeSelectedImport(
  userId: string,
  transaction: Transaction,
  receipt?: PaymentReceipt,
) {
  const changed = {
    ...manuallyExcludeImport(transaction, new Date().toISOString()),
    receipt: receipt || transaction.receipt,
  };
  const { data, error } = await browserDb()
    .from("transactions")
    .update({ data: changed })
    .eq("id", transaction.id)
    .eq("user_id", userId)
    .eq("data", JSON.stringify(transaction))
    .select("id");
  if (error || !data?.length)
    throw new Error("This import changed. Refresh and try again.");
}
