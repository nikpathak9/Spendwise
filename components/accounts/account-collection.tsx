"use client";
import { Plus } from "lucide-react";
import type {
  AccountKind,
  FinancialAccount,
  FinancialAccountSummary,
} from "@/types/account-preview";
import FinancialAccountCard from "./financial-account-card";

export default function AccountCollection({
  kind,
  accounts,
  onOpen,
  onEdit,
  onAdd,
}: {
  kind: AccountKind;
  accounts: FinancialAccountSummary[];
  onOpen: (account: FinancialAccount) => void;
  onEdit: (account: FinancialAccount) => void;
  onAdd: (kind: AccountKind) => void;
}) {
  const credit = kind === "credit";
  return (
    <section
      className="af-collection"
      aria-label={credit ? "Your credit cards" : "Your bank accounts"}
    >
      <div className="af-section-heading">
        <div>
          <h2>
            {credit ? "Your credit cards" : "Your bank accounts"}
            <span>{accounts.length}</span>
          </h2>
          <p>
            {credit
              ? "Only cards you add appear here. New or unidentified card alerts stay unassigned."
              : "UPI, transfers and linked debit cards, organized by account."}
          </p>
        </div>
        <div>
          <button
            className="button secondary small-button"
            onClick={() => onAdd(kind)}
          >
            <Plus size={15} />
            {credit ? "Add credit card" : "Add bank account"}
          </button>
        </div>
      </div>
      <div className="af-account-grid">
        {accounts.map((account, index) => (
          <FinancialAccountCard
            key={account.id}
            account={account}
            index={index}
            onOpen={onOpen}
            onEdit={onEdit}
          />
        ))}
        {!accounts.length && (
          <button className="af-add-empty" onClick={() => onAdd(kind)}>
            <Plus size={24} />
            <strong>
              {credit ? "Add your first credit card" : "Add a bank account"}
            </strong>
            <span>Give it a name and link matching imported payments.</span>
          </button>
        )}
      </div>
    </section>
  );
}
