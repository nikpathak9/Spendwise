"use client";
import { Plus } from "lucide-react";
import type { WorkspaceTab } from "@/types/workspace";
import { navigationSection } from "@/lib/workspace-navigation";

export default function PageHeading({
  tab,
  busy,
  onAdd,
}: {
  tab: WorkspaceTab;
  busy: boolean;
  onAdd: () => void;
}) {
  const section = navigationSection(tab);
  const descriptions = {
    Overview: "Your month at a glance.",
    Spending: "Where your money goes, by category and merchant.",
    Accounts: "Your bank accounts and credit cards, kept separate.",
    Transactions: "Search and manage your payments.",
    Review: "Resolve uncertain payments and possible duplicates.",
    Budgets: "Optional limits for the categories you choose.",
    Settings: "Connected inboxes, syncing and your data.",
  };
  return (
    <div className="page-heading compact-page-heading">
      <div>
        <h1>{section}</h1>
        <p>{descriptions[section]}</p>
      </div>
      {tab === "Transactions" && (
        <button className="button primary" disabled={busy} onClick={onAdd}>
          <Plus size={18} />
          Add expense
        </button>
      )}
    </div>
  );
}
