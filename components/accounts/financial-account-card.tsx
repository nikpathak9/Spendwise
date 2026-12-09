"use client";
import { ArrowUpRight, Landmark, CreditCard, Pencil } from "lucide-react";
import { money } from "@/lib/domain";
import { currencyMoney } from "@/lib/currency";
import type {
  FinancialAccount,
  FinancialAccountSummary,
} from "@/types/account-preview";

export default function FinancialAccountCard({
  account,
  index,
  onOpen,
  onEdit,
}: {
  account: FinancialAccountSummary;
  index: number;
  onOpen: (account: FinancialAccount) => void;
  onEdit: (account: FinancialAccount) => void;
}) {
  const credit = account.kind === "credit";
  return (
    <article
      className={`af-account-card ${credit ? `af-credit-card af-card-tone-${index % 3}` : "af-bank-card"}`}
      data-bank={account.bank.toLowerCase()}
    >
      <div className="af-card-top">
        <span className="af-bank-mark">
          {credit ? <CreditCard size={22} /> : <Landmark size={22} />}
        </span>
        <span className="af-card-bank">
          {account.bank || (credit ? "CREDIT CARD" : "BANK ACCOUNT")}
        </span>
        <button
          className="icon-button"
          aria-label={`Edit account ${account.name}`}
          onClick={() => onEdit(account)}
        >
          <Pencil size={15} />
        </button>
      </div>
      <button
        className="af-open-account"
        aria-label={`Open account ${account.name}${account.last4 ? ` ending ${account.last4}` : ""}`}
        onClick={() => onOpen(account)}
      >
        <span>
          <strong>{account.name}</strong>
          <small>
            {account.last4 ? `•••• ${account.last4}` : "Number not added"}
          </small>
        </span>
        <ArrowUpRight size={21} />
      </button>
      {!credit && account.upiIds.length > 0 && (
        <div className="af-upi-ids">{account.upiIds.join(" · ")}</div>
      )}
      <div className="af-card-spend">
        <span>
          {credit ? "Purchases captured · INR" : "Spending captured · INR"}
        </span>
        <strong>{money(account.spending)}</strong>
        {account.foreignSpending.map((value) => (
          <strong className="af-foreign-spend" key={value.currency}>
            + {currencyMoney(value.spending, value.currency)}
          </strong>
        ))}
      </div>
      <div className="af-card-foot">
        <span>
          {account.payments} {account.payments === 1 ? "payment" : "payments"}
        </span>
        <button className="af-card-action" onClick={() => onOpen(account)}>
          {account.reviewCount
            ? `${account.reviewCount} to review`
            : account.bindings.length
              ? "View transactions →"
              : "Link payment alerts →"}
        </button>
      </div>
    </article>
  );
}
