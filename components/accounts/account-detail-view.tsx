"use client";
import { ArrowLeft, Pencil } from "lucide-react";
import { money, type Transaction } from "@/lib/domain";
import type { FinancialAccount } from "@/types/account-preview";
import type { PaymentSourceRule } from "@/types/payment-source";
import { monthLabel } from "@/lib/dates";
import { useAccountActivity } from "@/hooks/use-account-activity";
import TransactionFilters from "@/components/transactions/transaction-filters";
import TransactionTable from "@/components/transactions/transaction-table";
import CurrencySummary from "@/components/transactions/currency-summary";

export default function AccountDetailView({
  account,
  items,
  month,
  sourceRules,
  onBack,
  onEditAccount,
  onEdit,
  onAdd,
}: {
  account?: FinancialAccount;
  items: Transaction[];
  month: string;
  sourceRules: PaymentSourceRule[];
  onBack: () => void;
  onEditAccount: (account: FinancialAccount) => void;
  onEdit: (transaction: Transaction) => void;
  onAdd: () => void;
}) {
  const activity = useAccountActivity(items, month, sourceRules);
  return (
    <div className="af-account-detail">
      <button className="text-button af-back" onClick={onBack}>
        <ArrowLeft size={16} />
        Back to accounts
      </button>
      <div className="af-detail-heading">
        <div>
          <span className="af-section-index">
            {account
              ? account.kind === "credit"
                ? "CREDIT CARD"
                : "BANK ACCOUNT"
              : "NEEDS A HOME"}
          </span>
          <h2>{account?.name || "Unassigned & cash"}</h2>
          <p>
            {account
              ? `${account.bank || "Account"}${account.last4 ? ` · •••• ${account.last4}` : ""}`
              : "These payments have not been linked to a bank account or credit card."}{" "}
            · {monthLabel(month)}
          </p>
        </div>
        {account && (
          <button
            className="button secondary"
            onClick={() => onEditAccount(account)}
          >
            <Pencil size={15} />
            Edit &amp; link sources
          </button>
        )}
      </div>
      <div className="af-detail-stats">
        <div>
          <span>
            {account?.kind === "credit" ? "INR purchases" : "INR spending"}
          </span>
          <strong>{money(activity.figures.spending)}</strong>
        </div>
        <div>
          <span>Payments</span>
          <strong>
            {activity.monthly.filter((item) => item.kind === "expense").length}
          </strong>
        </div>
        <div>
          <span>Refunds captured</span>
          <strong>{money(activity.figures.refunds)}</strong>
        </div>
        <div>
          <span>Income captured</span>
          <strong>{money(activity.figures.income)}</strong>
        </div>
      </div>
      <CurrencySummary items={activity.monthly} />
      {!activity.monthly.some((item) => item.kind === "expense") && (
        <p className="review-note">
          No purchases have been imported for this month. Use Connections →
          Recover a missing month to scan its payment alerts.
        </p>
      )}
      <p className="af-data-note">
        Amounts reflect imported records for this period.{" "}
        {account?.kind === "credit"
          ? "Statement balance, credit limit and due date are not available from payment alerts."
          : "A live bank balance is not available from transaction alerts alone."}
      </p>
      <section className="panel transactions-panel">
        <div className="panel-heading">
          <div>
            <h2>Account activity</h2>
            <p>
              {activity.filtered.length} matching records · includes purchases,
              refunds and marked transfers
            </p>
          </div>
          <select
            aria-label="Filter account transaction type"
            value={activity.kind}
            onChange={(event) => activity.setKind(event.target.value)}
          >
            <option value="all">All transaction types</option>
            <option value="expense">Expenses</option>
            <option value="income">Income</option>
            <option value="refund">Refunds</option>
            <option value="transfer">Transfers / card repayments</option>
          </select>
        </div>
        <TransactionFilters
          query={activity.query}
          setQuery={activity.setQuery}
          category={activity.category}
          setCategory={activity.setCategory}
          method={activity.method}
          setMethod={activity.setMethod}
          currency={activity.currency}
          setCurrency={activity.setCurrency}
          allCategories={activity.categories}
        />
        <TransactionTable
          rows={activity.filtered}
          sourceRules={sourceRules}
          onEdit={onEdit}
          onAdd={onAdd}
          hasFilters={activity.hasFilters}
        />
      </section>
    </div>
  );
}
