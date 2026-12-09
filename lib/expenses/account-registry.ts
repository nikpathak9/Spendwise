import { z } from "zod";
import type { FinancialAccount } from "../../types/account-preview";

export const accountRegistrySchema = z
  .array(
    z.object({
      id: z.string().min(1).max(250),
      kind: z.enum(["bank", "credit"]),
      name: z.string().min(1).max(80),
      bank: z.string().max(80),
      last4: z.string().regex(/^(?:\d{4})?$/),
      bindings: z.array(z.string()),
    }),
  )
  .superRefine((accounts, context) => {
    if (new Set(accounts.map((account) => account.id)).size !== accounts.length)
      context.addIssue({
        code: "custom",
        message: "Each account needs a unique identity.",
      });
    const bindings = accounts.flatMap((account) => account.bindings);
    if (new Set(bindings).size !== bindings.length)
      context.addIssue({
        code: "custom",
        message: "A payment source can belong to only one account.",
      });
  });

export type AccountRegistry = {
  accounts: FinancialAccount[];
  version: number;
  initialized: boolean;
};
export function registryFromRow(row: {
  account_registry: unknown;
  account_registry_version: number;
}): AccountRegistry {
  return {
    accounts:
      row.account_registry === null
        ? []
        : accountRegistrySchema.parse(row.account_registry),
    version: row.account_registry_version,
    initialized: row.account_registry !== null,
  };
}
export function needsAccountMigration(
  registry: AccountRegistry,
  local: FinancialAccount[],
): boolean {
  // A saved empty registry is intentional. Never resurrect profiles from a stale browser cache.
  return !registry.initialized && local.length > 0;
}
