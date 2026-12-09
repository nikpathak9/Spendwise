import { browserDb } from "@/lib/supabase";
import {
  accountRegistrySchema,
  needsAccountMigration,
  registryFromRow,
  type AccountRegistry,
} from "@/lib/expenses/account-registry";
import type { FinancialAccount } from "@/types/account-preview";

const columns = "account_registry,account_registry_version";
export async function fetchAccountRegistry(
  owner: string,
): Promise<AccountRegistry> {
  const db = browserDb();
  const { data, error } = await db
    .from("preferences")
    .select(columns)
    .eq("user_id", owner)
    .maybeSingle();
  if (error)
    throw new Error(
      "Could not load your saved accounts and cards. Please retry.",
    );
  return data
    ? registryFromRow(data)
    : { accounts: [], version: 0, initialized: false };
}
export async function saveAccountRegistry(
  owner: string,
  before: AccountRegistry,
  accounts: FinancialAccount[],
  db = browserDb(),
): Promise<AccountRegistry> {
  const parsed = accountRegistrySchema.parse(accounts);
  const { error: initialError } = await db
    .from("preferences")
    .upsert(
      { user_id: owner },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
  if (initialError) throw new Error("Could not prepare your account settings.");
  let update = db
    .from("preferences")
    .update({
      account_registry: parsed,
      account_registry_version: before.version + 1,
    })
    .eq("user_id", owner)
    .eq("account_registry_version", before.version);
  if (!before.initialized) update = update.is("account_registry", null);
  const { data, error } = await update.select(columns).maybeSingle();
  if (error)
    throw new Error("Could not save your accounts and cards. Please retry.");
  if (!data)
    throw new Error(
      "Your card setup changed in another window. Close this editor and refresh the page before editing again.",
    );
  return registryFromRow(data);
}
export async function loadAndMigrateAccountRegistry(
  owner: string,
  local: FinancialAccount[],
): Promise<AccountRegistry> {
  const current = await fetchAccountRegistry(owner);
  if (!needsAccountMigration(current, local)) return current;
  try {
    return await saveAccountRegistry(owner, current, local);
  } catch (error) {
    // Another browser can complete initialization while this browser is migrating.
    const latest = await fetchAccountRegistry(owner);
    if (latest.initialized) return latest;
    throw error;
  }
}
