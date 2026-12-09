"use client";
import { ArrowRight, Inbox } from "lucide-react";
import type { Transaction } from "@/lib/domain";
import { monthlySpending } from "@/lib/expenses/spending";
import { filterTransactions } from "@/lib/expenses/selectors";
import type { FinancialAccount } from "@/types/account-preview";
import type { WorkspaceTab } from "@/types/workspace";
import type { useAccountPreview } from "@/hooks/use-account-preview";
import OverviewAccountRow from "./overview-account-row";
import RecentActivity from "./recent-activity";
import SpendingSnapshot from "./spending-snapshot";
import FundingTile from "./funding-tile";
import OverviewSkeleton from "./overview-skeleton";

export default function OverviewView({
  preview,
  items,
  month,
  loading,
  reviewCount,
  duplicateCount,
  onNavigate,
  onOpen,
  onEdit,
}: {
  preview: ReturnType<typeof useAccountPreview>;
  items: Transaction[];
  month: string;
  loading: boolean;
  reviewCount: number;
  duplicateCount: number;
  onNavigate: (tab: WorkspaceTab) => void;
  onOpen: (account: FinancialAccount) => void;
  onEdit: (item: Transaction) => void;
}) {
  const spending = monthlySpending(items, month, "INR");
  const monthly = filterTransactions(items, {
    month,
    query: "",
    category: "All categories",
    method: "All methods",
    reviewOnly: false,
  });
  const unassigned = preview.unassigned.filter((item) =>
    item.date.startsWith(month),
  );
  if (loading) return <OverviewSkeleton />;
  return (
    <div className="overview-view">
      <SpendingSnapshot
        spending={spending}
        items={monthly}
        month={month}
        onExplore={() => onNavigate("Spending")}
      />
      {preview.ready && (
        <section
          className="overview-funding"
          aria-label="Spending by payment source"
        >
          {(["bank", "credit"] as const).map((kind) => (
            <FundingTile
              key={kind}
              kind={kind}
              amount={preview.summaries
                .filter((account) => account.kind === kind)
                .reduce((sum, account) => sum + account.spending, 0)}
              total={spending.spending}
              onOpen={() =>
                onNavigate(kind === "bank" ? "Bank accounts" : "Credit cards")
              }
            />
          ))}
          <FundingTile
            kind="unassigned"
            amount={monthlySpending(unassigned, month, "INR").spending}
            total={spending.spending}
            onOpen={() => {
              onNavigate("Bank accounts");
              preview.selectAccount("unassigned");
            }}
          />
        </section>
      )}
      {(reviewCount > 0 || duplicateCount > 0) && (
        <section className="overview-attention" aria-label="Needs attention">
          <span className="overview-attention-icon">
            <Inbox size={18} />
          </span>
          <span>
            <strong>Needs attention</strong>
            <small>Across your imported history</small>
          </span>
          {reviewCount > 0 && (
            <button
              className="text-button"
              onClick={() => onNavigate("Review inbox")}
            >
              {reviewCount} payments to review <ArrowRight size={14} />
            </button>
          )}
          {duplicateCount > 0 && (
            <button
              className="text-button"
              onClick={() => onNavigate("Duplicates")}
            >
              {duplicateCount} possible duplicate{" "}
              {duplicateCount === 1 ? "pair" : "pairs"} <ArrowRight size={14} />
            </button>
          )}
        </section>
      )}
      <div className="overview-columns">
        <section className="panel overview-accounts">
          <div className="panel-heading">
            <div>
              <h2>Your accounts</h2>
              <p>Linked accounts & cards</p>
            </div>
            <button
              className="text-button"
              onClick={() => onNavigate("Bank accounts")}
            >
              Manage <ArrowRight size={15} />
            </button>
          </div>
          {!preview.ready ? (
            <p className="overview-empty" role="status">
              {preview.error || "Loading accounts…"}
              {preview.error && (
                <button className="text-button" onClick={preview.reload}>
                  Retry
                </button>
              )}
            </p>
          ) : (
            <>
              {preview.error && (
                <p className="overview-empty" role="status">
                  {preview.error}{" "}
                  <button className="text-button" onClick={preview.reload}>
                    Retry
                  </button>
                </p>
              )}
              <div className="overview-account-list">
                {preview.summaries.map((account) => (
                  <OverviewAccountRow
                    account={account}
                    key={account.id}
                    onOpen={onOpen}
                  />
                ))}
              </div>
              {!preview.summaries.length && (
                <p className="overview-empty">
                  Add your bank accounts and cards to organise imported
                  payments.
                </p>
              )}
              {unassigned.length > 0 && (
                <button
                  className="overview-unassigned"
                  onClick={() => {
                    onNavigate("Bank accounts");
                    preview.selectAccount("unassigned");
                  }}
                >
                  <span>
                    {unassigned.length} unassigned or cash{" "}
                    {unassigned.length === 1 ? "record" : "records"}
                  </span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              )}
            </>
          )}
        </section>
        <RecentActivity
          items={monthly}
          onEdit={onEdit}
          onAll={() => onNavigate("Transactions")}
        />
      </div>
    </div>
  );
}
