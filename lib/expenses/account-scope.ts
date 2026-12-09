import type { Transaction } from "../domain";
import type {
  AccountScope,
  FinancialAccount,
} from "../../types/account-preview";
import type { PaymentSourceRule } from "../../types/payment-source";
import { accountForTransaction } from "./account-preview";

export function matchesAccountScope(
  item: Transaction,
  scope: AccountScope,
  accounts: FinancialAccount[],
  rules: PaymentSourceRule[] = [],
) {
  if (scope === "all") return true;
  const account = accountForTransaction(item, accounts, rules);
  if (scope === "unassigned") return !account;
  if (scope === "bank" || scope === "credit") return account?.kind === scope;
  return account?.id === scope.slice("account:".length);
}

export function accountScopeLabel(
  scope: AccountScope,
  accounts: FinancialAccount[],
): string {
  if (scope === "all") return "All accounts";
  if (scope === "bank") return "Bank accounts";
  if (scope === "credit") return "Credit cards";
  if (scope === "unassigned") return "Unassigned & cash";
  const account = accounts.find((item) => `account:${item.id}` === scope);
  return account
    ? `${account.name}${account.last4 ? ` · ••${account.last4}` : ""}`
    : "Account unavailable";
}

export function scopeTransactions(
  items: Transaction[],
  scope: AccountScope,
  accounts: FinancialAccount[],
  rules: PaymentSourceRule[] = [],
) {
  return items.filter((item) =>
    matchesAccountScope(item, scope, accounts, rules),
  );
}
