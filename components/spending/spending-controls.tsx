"use client";
import type { AccountScope, FinancialAccount } from "@/types/account-preview";
import type { Currency } from "@/types/currency";
import type { WorkspacePeriod } from "@/types/workspace";
import { accountScopeLabel } from "@/lib/expenses/account-scope";
import PeriodToolbar from "@/components/workspace/period-toolbar";

export default function SpendingControls({
  period,
  accounts,
  scope,
  onScopeChange,
  currency,
  currencies,
  onCurrencyChange,
  count,
  onImport,
  onExport,
}: {
  period: WorkspacePeriod;
  accounts: FinancialAccount[];
  scope: AccountScope;
  onScopeChange: (scope: AccountScope) => void;
  currency: Currency;
  currencies: Currency[];
  onCurrencyChange: (currency: Currency) => void;
  count: number;
  onImport: () => void;
  onExport: () => void;
}) {
  const missing =
    scope.startsWith("account:") &&
    !accounts.some((account) => `account:${account.id}` === scope);
  return (
    <div className="spending-controls">
      <PeriodToolbar
        {...period}
        transactionCount={count}
        actionCountLabel={`${count} outgoing ${count === 1 ? "payment" : "payments"} · ${currency}`}
        onImport={onImport}
        onExport={onExport}
        showActions
        compactCurrentMonth
      >
        <div className="spending-filter-fields">
          <label className="field">
            <span className="sr-only">Currency</span>
            <select
              aria-label="Currency"
              value={currency}
              onChange={(event) =>
                onCurrencyChange(event.target.value as Currency)
              }
            >
              {currencies.map((code) => (
                <option value={code} key={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="sr-only">Account or card</span>
            <select
              aria-label="Account or card"
              value={scope}
              onChange={(event) =>
                onScopeChange(event.target.value as AccountScope)
              }
            >
              <option value="all">All accounts</option>
              <option value="bank">Bank accounts</option>
              <option value="credit">Credit cards</option>
              <option value="unassigned">Unassigned & cash</option>
              {missing && (
                <option value={scope} disabled>
                  Account unavailable
                </option>
              )}
              {(["bank", "credit"] as const).map(
                (kind) =>
                  accounts.some((account) => account.kind === kind) && (
                    <optgroup
                      label={
                        kind === "bank"
                          ? "Your bank accounts"
                          : "Your credit cards"
                      }
                      key={kind}
                    >
                      {accounts
                        .filter((account) => account.kind === kind)
                        .map((account) => (
                          <option
                            value={`account:${account.id}`}
                            key={account.id}
                          >
                            {accountScopeLabel(
                              `account:${account.id}`,
                              accounts,
                            )}
                          </option>
                        ))}
                    </optgroup>
                  ),
              )}
            </select>
          </label>
        </div>
      </PeriodToolbar>
    </div>
  );
}
