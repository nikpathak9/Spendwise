import { z } from "zod";
import { defaultBudgets, seedTransactions } from "@/lib/domain";
import type { WorkspaceSnapshot } from "@/types/workspace";
import type { Transaction } from "@/lib/domain";
import { isCurrency } from "../currency";

const DEMO_KEY = "spendwise-demo-v1";
const transactionSchema: z.ZodType<Transaction> = z.lazy(() =>
  z
    .object({
      id: z.string(),
      amount: z.number().int().positive(),
      currency: z
        .custom<NonNullable<Transaction["currency"]>>(
          (value) => typeof value === "string" && isCurrency(value),
        )
        .optional(),
      merchant: z.string(),
      date: z.string(),
      category: z.string(),
      method: z.enum(["UPI", "Card", "Bank transfer", "Cash"]),
      kind: z.enum(["expense", "income", "refund", "transfer"]),
      account: z.string(),
      source: z.enum(["Manual", "Gmail", "CSV", "Demo"]),
      review: z.boolean(),
      cardType: z.enum(["debit", "credit"]).optional(),
      payerUpiId: z.string().optional(),
      reference: z.string().optional(),
      messageId: z.string().optional(),
      connectionId: z.string().optional(),
      duplicateKeptWith: z
        .array(
          z.object({
            otherId: z.string(),
            ownVersion: z.string(),
            otherVersion: z.string(),
            reviewedAt: z.string(),
          }),
        )
        .optional(),
      duplicateMerge: z
        .object({
          keptId: z.string(),
          mergedAt: z.string(),
          keptBefore: transactionSchema,
          keptAfter: transactionSchema,
        })
        .optional(),
    })
    .passthrough(),
);
const snapshotSchema = z.object({
  items: z.array(transactionSchema),
  budgets: z.array(
    z.object({ category: z.string(), limit: z.number().int().nonnegative() }),
  ),
  rules: z.array(z.object({ merchant: z.string(), category: z.string() })),
  paymentSources: z
    .array(
      z.object({
        key: z.string(),
        label: z.string(),
        cardType: z.enum(["debit", "credit"]).optional(),
      }),
    )
    .optional(),
});
export function createDemoSnapshot(): WorkspaceSnapshot {
  return {
    items: seedTransactions(),
    budgets: defaultBudgets.map((budget) => ({ ...budget })),
    rules: [],
  };
}
export function readDemoSnapshot(
  storage: Pick<Storage, "getItem">,
): WorkspaceSnapshot {
  try {
    const parsed = snapshotSchema.safeParse(
      JSON.parse(storage.getItem(DEMO_KEY) || "null"),
    );
    if (parsed.success) return parsed.data;
  } catch {
    /* Missing or invalid browser data falls back to the demo. */
  }
  return createDemoSnapshot();
}
export function writeDemoSnapshot(
  storage: Pick<Storage, "setItem">,
  snapshot: WorkspaceSnapshot,
) {
  storage.setItem(DEMO_KEY, JSON.stringify(snapshot));
}
