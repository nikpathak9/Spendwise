"use client";
import { useState } from "react";
import { ChevronRight, RefreshCw } from "lucide-react";
import type { Transaction } from "@/lib/domain";
import { currencyOf, isCurrency } from "@/lib/currency";
import type {
  WorkspaceDialog,
  WorkspaceTab,
  WorkspaceUser,
} from "@/types/workspace";
import { signOut } from "@/services/auth-client";
import { useToast } from "@/hooks/use-toast";
import { useAsyncAction } from "@/hooks/use-async-action";
import { useWorkspaceData } from "@/hooks/use-workspace-data";
import { useExpenseActions } from "@/hooks/use-expense-actions";
import { useGmailConnections } from "@/hooks/use-gmail-connections";
import { useImportReview } from "@/hooks/use-import-review";
import { useGmailReturn } from "@/hooks/use-gmail-return";
import { useAuthReturn } from "@/hooks/use-auth-return";
import { useTransactionFilters } from "@/hooks/use-transaction-filters";
import { useWorkspacePeriod } from "@/hooks/use-workspace-period";
import { useWorkspaceSummary } from "@/hooks/use-workspace-summary";
import { useCsvTransfer } from "@/hooks/use-csv-transfer";
import { useDuplicateReview } from "@/hooks/use-duplicate-review";
import { useAccountPreview } from "@/hooks/use-account-preview";
import { useCardEmailRefresh } from "@/hooks/use-card-email-refresh";
import { useGmailMonthImport } from "@/hooks/use-gmail-month-import";
import AccountFirstView from "@/components/accounts/account-first-view";
import DuplicateReviewView from "@/components/duplicates/duplicate-review-view";
import OverviewView from "@/components/overview/overview-view";
import Sidebar from "@/components/layout/sidebar";
import Topbar from "@/components/layout/topbar";
import WorkspaceFooter from "@/components/layout/workspace-footer";
import Toast from "@/components/ui/toast";
import TransactionsView from "@/components/transactions/transactions-view";
import ReviewInboxView from "@/components/review/review-inbox-view";
import { useBulkReviewActions } from "@/hooks/use-bulk-review-actions";
import BudgetsView from "@/components/budgets/budgets-view";
import SpendingView from "@/components/spending/spending-view";
import { useBudgetActions } from "@/hooks/use-budget-actions";
import ConnectionsView from "@/components/connections/connections-view";
import { useGmailAutoSync } from "@/hooks/use-gmail-auto-sync";
import GmailSyncIndicator from "@/components/layout/gmail-sync-indicator";
import PageHeading from "./page-heading";
import PeriodToolbar from "./period-toolbar";
import WorkspaceDialogs from "./workspace-dialogs";
import SectionNavigation from "./section-navigation";
import WorkspaceSetup from "./workspace-setup";

export default function Workspace({ user }: { user: WorkspaceUser | null }) {
  const [tab, setTab] = useState<WorkspaceTab>("Overview");
  const [mobile, setMobile] = useState(false);
  const [dialog, setDialog] = useState<WorkspaceDialog>(null);
  const { toast, notify, dismiss } = useToast();
  const { busy: actionBusy, run } = useAsyncAction(notify);
  const data = useWorkspaceData(user, true, notify);
  const snapshot = {
    items: data.allItems,
    budgets: data.budgets,
    rules: data.rules,
    paymentSources: data.paymentSources,
  };
  const actions = useExpenseActions({
    user,
    snapshot,
    setSnapshot: data.setSnapshot,
    run,
    notify,
  });
  const budgetActions = useBudgetActions(
    user,
    data.budgets,
    data.setSnapshot,
    data.reload,
    run,
    notify,
  );
  const gmail = useGmailConnections(user, notify, run, data.reload);
  const importReview = useImportReview(user, notify, run, data.reload);
  const cardEmails = useCardEmailRefresh(run, notify, data.reload);
  const monthImports = useGmailMonthImport(run, notify, data.reload);
  const duplicates = useDuplicateReview(
    user,
    data.allItems,
    data.setSnapshot,
    data.reload,
    run,
    notify,
  );
  const sourceRules = data.paymentSources || [];
  const applyBulkReview = useBulkReviewActions(
    user,
    data.allItems,
    data.setSnapshot,
    data.reload,
    run,
    notify,
  );
  const period = useWorkspacePeriod();
  const accountPreview = useAccountPreview(
    user?.id || "demo",
    data.items,
    sourceRules,
    period.month,
  );
  const filters = useTransactionFilters(
    data.items,
    tab === "Review inbox",
    sourceRules,
    period,
    accountPreview.accounts,
  );
  const summary = useWorkspaceSummary(
    data.items,
    data.budgets,
    filters.month,
    sourceRules,
  );
  const csv = useCsvTransfer(notify, (transactions) =>
    setDialog({ type: "import", transactions }),
  );
  const busy = actionBusy || !data.ready;
  const autoSync = useGmailAutoSync(
    user?.id || null,
    gmail.connections,
    busy || Boolean(dialog),
    data.reload,
  );
  useGmailReturn(notify, setTab);
  useAuthReturn(notify, setDialog);

  function navigate(next: WorkspaceTab) {
    accountPreview.selectAccount(null);
    setTab(next);
    setMobile(false);
    filters.reset();
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function addExpense() {
    setDialog({ type: "transaction", transaction: {} });
  }
  function editExpense(transaction: Transaction) {
    setDialog({ type: "transaction", transaction });
  }
  function openSignIn() {
    setDialog({ type: "sign-in" });
  }
  function exportTransactions() {
    let rows = filters.filtered;
    if (tab === "Spending")
      rows = rows.filter(
        (item) =>
          item.kind === "expense" &&
          currencyOf(item) ===
            (isCurrency(filters.currency) ? filters.currency : "INR"),
      );
    if (
      accountPreview.selectedId &&
      ["Overview", "Bank accounts", "Credit cards"].includes(tab)
    )
      rows = accountPreview.detailMonthly;
    else if (tab === "Bank accounts") rows = accountPreview.bankMonthly;
    else if (tab === "Credit cards") rows = accountPreview.creditMonthly;
    csv.download(rows, filters.month, sourceRules);
  }
  function connectGmail() {
    if (!user) {
      openSignIn();
      return;
    }
    location.href = "/api/gmail/connect";
  }

  return (
    <div className="app-shell">
      <Sidebar
        tab={tab}
        mobile={mobile}
        user={user}
        reviewCount={summary.reviewCount}
        duplicateCount={duplicates.candidates.length}
        navigate={navigate}
        onClose={() => setMobile(false)}
        onSignIn={openSignIn}
        onSignOut={() => {
          void run(signOut);
        }}
      />
      <div className="main-shell">
        <Topbar
          tab={tab}
          user={user}
          navigate={navigate}
          onMenu={() => setMobile(true)}
          syncIndicator={
            user && gmail.connections.length ? (
              <GmailSyncIndicator
                enabled={autoSync.enabled}
                online={autoSync.online}
                statuses={autoSync.statuses}
                onOpen={() => navigate("Connections")}
              />
            ) : undefined
          }
        />
        <main>
          <PageHeading tab={tab} busy={busy} onAdd={addExpense} />
          {!user && (
            <div className="demo-banner">
              <span>
                <span className="demo-label">DEMO</span> You're exploring sample
                expenses. Connect your account to start your own history.
              </span>
              <a className="text-button" href="/">
                Leave demo <ChevronRight size={15} />
              </a>
            </div>
          )}
          {busy && (
            <div className="loading-strip" role="status">
              <RefreshCw size={14} className="spin" />{" "}
              {actionBusy
                ? "Working… Please keep this page open."
                : "Loading your workspace…"}
            </div>
          )}
          {tab !== "Connections" &&
            tab !== "Duplicates" &&
            tab !== "Spending" && (
              <PeriodToolbar
                month={filters.month}
                setMonth={filters.setMonth}
                shiftMonth={filters.shiftMonth}
                transactionCount={summary.monthly.length}
                onImport={csv.openFilePicker}
                onExport={exportTransactions}
                showActions={
                  tab === "Transactions" || Boolean(accountPreview.selectedId)
                }
              />
            )}
          <SectionNavigation tab={tab} onNavigate={navigate} />
          {tab === "Overview" &&
            user &&
            data.ready &&
            data.allItems.length === 0 && (
              <WorkspaceSetup
                busy={busy}
                connected={gmail.connections.length > 0}
                onConnect={() => navigate("Connections")}
                onImport={csv.openFilePicker}
                onAdd={addExpense}
              />
            )}
          {tab === "Overview" && (
            <OverviewView
              preview={accountPreview}
              items={data.items}
              month={filters.month}
              loading={!data.ready}
              reviewCount={summary.reviewCount}
              duplicateCount={duplicates.candidates.length}
              onNavigate={navigate}
              onOpen={(account) => {
                navigate(
                  account.kind === "bank" ? "Bank accounts" : "Credit cards",
                );
                accountPreview.selectAccount(account.id);
              }}
              onEdit={editExpense}
            />
          )}
          {(tab === "Bank accounts" || tab === "Credit cards") && (
            <AccountFirstView
              preview={accountPreview}
              view={tab === "Bank accounts" ? "bank" : "credit"}
              month={filters.month}
              sourceRules={sourceRules}
              onOpen={(account) => {
                navigate(
                  account.kind === "bank" ? "Bank accounts" : "Credit cards",
                );
                accountPreview.selectAccount(account.id);
              }}
              onEdit={editExpense}
              onAdd={addExpense}
            />
          )}
          {tab === "Duplicates" && (
            <DuplicateReviewView
              review={duplicates}
              items={data.allItems}
              sourceRules={sourceRules}
              busy={busy}
              onEdit={editExpense}
              onMerge={(pair) =>
                setDialog({
                  type: "duplicate-merge",
                  first: pair.first,
                  second: pair.second,
                })
              }
            />
          )}
          {tab === "Review inbox" && (
            <ReviewInboxView
              key={user?.id || "demo"}
              filters={filters}
              rules={data.rules}
              allCategories={summary.allCategories}
              busy={busy}
              onPreview={(plan) =>
                setDialog({
                  type: "bulk-review",
                  plan,
                  owner: user?.id || "demo",
                })
              }
              onEdit={editExpense}
              loading={!data.ready}
            />
          )}
          {tab === "Transactions" && (
            <TransactionsView
              filters={filters}
              allCategories={summary.allCategories}
              onEdit={editExpense}
              onAdd={addExpense}
            />
          )}
          {tab === "Budgets" && (
            <BudgetsView
              budgets={data.budgets}
              monthly={summary.monthly}
              loading={!data.ready}
              onSpending={() => navigate("Spending")}
              onClear={() =>
                setDialog({ type: "clear-budgets", budgets: data.budgets })
              }
              onEdit={(budget) => setDialog({ type: "budget", budget })}
            />
          )}
          {tab === "Spending" && (
            <SpendingView
              key={user?.id || "demo"}
              items={data.items}
              period={period}
              loading={!data.ready || !accountPreview.ready}
              accountError={accountPreview.error}
              onRetryAccounts={accountPreview.reload}
              accounts={accountPreview.accounts}
              sourceRules={sourceRules}
              accountScope={filters.accountScope}
              onAccountScopeChange={filters.setAccountScope}
              onImport={csv.openFilePicker}
              onExport={exportTransactions}
              currency={isCurrency(filters.currency) ? filters.currency : "INR"}
              owner={user?.id || null}
              onImportMonth={(month) => {
                filters.setMonth(month);
                navigate("Connections");
              }}
              onCurrencyChange={filters.setCurrency}
              onCategorySelect={(category, currency) => {
                const scope = filters.accountScope;
                navigate("Transactions");
                filters.setAccountScope(scope);
                filters.setCategory(category);
                filters.setCurrency(currency);
                filters.setExpenseOnly(true);
              }}
              onMerchantSelect={(merchant, currency) => {
                const scope = filters.accountScope;
                navigate("Transactions");
                filters.setAccountScope(scope);
                filters.setMerchant(merchant);
                filters.setCurrency(currency);
                filters.setExpenseOnly(true);
              }}
            />
          )}
          {tab === "Connections" && (
            <ConnectionsView
              user={user}
              connections={gmail.connections}
              autoSync={autoSync}
              busy={busy}
              sync={gmail.sync}
              disconnect={gmail.disconnect}
              reprocess={gmail.reprocess}
              audit={importReview.audit}
              readCards={cardEmails.refresh}
              cardReport={cardEmails.report}
              importMonth={monthImports.scan}
              selectedMonth={filters.month}
              monthReport={monthImports.report}
              excludedItems={data.excludedItems}
              onRestore={importReview.restore}
              auditReport={importReview.report}
              onConnect={connectGmail}
              onReset={() => setDialog({ type: "reset" })}
              onExport={exportTransactions}
            />
          )}
          <WorkspaceFooter signedIn={Boolean(user)} />
        </main>
      </div>
      <input
        ref={csv.file}
        type="file"
        className="sr-only"
        accept=".csv,text/csv"
        onChange={(event) => {
          const selected = event.target.files?.[0];
          if (selected) void csv.importFile(selected);
          event.target.value = "";
        }}
      />
      {toast && <Toast toast={toast} onDismiss={dismiss} />}
      <WorkspaceDialogs
        dialog={dialog}
        onChange={setDialog}
        busy={busy}
        allCategories={summary.allCategories}
        rules={data.rules}
        onMergeDuplicates={duplicates.merge}
        actions={actions}
        budgetActions={budgetActions}
        sourceRules={sourceRules}
        onBulkReview={applyBulkReview}
        onExclude={async (transaction, receipt) => {
          if ((await importReview.exclude(transaction, receipt))?.ok)
            setDialog(null);
        }}
      />
    </div>
  );
}
