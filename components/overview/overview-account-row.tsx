"use client";
import { ChevronRight, CreditCard, Landmark } from "lucide-react";
import { money } from "@/lib/domain";
import { currencyMoney } from "@/lib/currency";
import type {
  FinancialAccount,
  FinancialAccountSummary,
} from "@/types/account-preview";

export default function OverviewAccountRow({
  account,
  onOpen,
}: {
  account: FinancialAccountSummary;
  onOpen: (account: FinancialAccount) => void;
}) {
  return (
    <button
      className={`overview-account-row ${account.kind}`}
      data-bank={account.bank.toLowerCase()}
      onClick={() => onOpen(account)}
    >
      <span
        className={`overview-account-icon ${account.kind === "credit" ? "credit" : ""}`}
      >
        {account.kind === "credit" ? (
          <CreditCard size={21} />
        ) : (
          <Landmark size={20} />
        )}
      </span>
      <span className="overview-account-name">
        <strong>{account.name}</strong>
        <small>
          <span className="overview-account-kind">
            {account.kind === "credit" ? "Credit" : "Bank"}
          </span>
          {account.last4 ? ` · ••${account.last4}` : ""}
        </small>
      </span>
      <span className="overview-account-amount">
        <strong>{money(account.spending)}</strong>
        {account.foreignSpending.map((value) => (
          <small key={value.currency}>
            {currencyMoney(value.spending, value.currency)}
          </small>
        ))}
        <small>
          {account.payments} {account.payments === 1 ? "payment" : "payments"}
        </small>
      </span>
      <ChevronRight size={16} />
    </button>
  );
}
