"use client";
import type { Rule, Transaction } from "@/lib/domain";
import type { PaymentReceipt } from "@/types/payment-receipt";
import { transactionMoney } from "@/lib/currency";
import type { WorkspaceDialog } from "@/types/workspace";
import type { useExpenseActions } from "@/hooks/use-expense-actions";
import type { useBudgetActions } from "@/hooks/use-budget-actions";
import TransactionEditor from "@/components/transactions/transaction-editor";
import CsvImportDialog from "@/components/transactions/csv-import-dialog";
import BudgetEditor from "@/components/budgets/budget-editor";
import SignInDialog from "@/components/auth/sign-in-dialog";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import DuplicateMergeDialog from "@/components/duplicates/duplicate-merge-dialog";
import BulkReviewPreview from "@/components/review/bulk-review-preview";
import type { BulkReviewPlan } from "@/types/bulk-review";
import type { PaymentSourceRule } from "@/types/payment-source";
type WorkspaceDialogsProps = {
  dialog: WorkspaceDialog;
  onChange: (dialog: WorkspaceDialog) => void;
  busy: boolean;
  allCategories: string[];
  rules: Rule[];
  actions: ReturnType<typeof useExpenseActions>;
  budgetActions: ReturnType<typeof useBudgetActions>;
  sourceRules: PaymentSourceRule[];
  onBulkReview: (
    plan: BulkReviewPlan,
    owner: string,
  ) => Promise<{ ok: boolean }>;
  onExclude: (transaction: Transaction, receipt?: PaymentReceipt) => void;
  onMergeDuplicates: (
    first: Transaction,
    second: Transaction,
    category: string,
  ) => Promise<{ ok: boolean }>;
};
export default function WorkspaceDialogs({
  dialog,
  onChange,
  busy,
  allCategories,
  rules,
  actions,
  budgetActions,
  sourceRules,
  onBulkReview,
  onExclude,
  onMergeDuplicates,
}: WorkspaceDialogsProps) {
  const onClose = () => onChange(null);
  if (!dialog) return null;
  switch (dialog.type) {
    case "bulk-review":
      return (
        <BulkReviewPreview
          plan={dialog.plan}
          busy={busy}
          sourceRules={sourceRules}
          onClose={onClose}
          onApply={async () => {
            if ((await onBulkReview(dialog.plan, dialog.owner)).ok) onClose();
          }}
        />
      );
    case "duplicate-merge":
      return (
        <DuplicateMergeDialog
          first={dialog.first}
          second={dialog.second}
          busy={busy}
          onClose={onClose}
          onMerge={async (category) => {
            if (
              (await onMergeDuplicates(dialog.first, dialog.second, category))
                .ok
            )
              onClose();
          }}
        />
      );
    case "transaction":
      return (
        <TransactionEditor
          value={dialog.transaction}
          allCategories={allCategories}
          rules={rules}
          busy={busy}
          onClose={onClose}
          onSave={async (transaction, remember) => {
            if ((await actions.saveTransaction(transaction, remember)).ok)
              onClose();
          }}
          onDelete={(transaction) => onChange({ type: "delete", transaction })}
          onExclude={onExclude}
        />
      );
    case "budget":
      return (
        <BudgetEditor
          budget={dialog.budget}
          allCategories={allCategories}
          busy={busy}
          onClose={onClose}
          onSave={async (category, limit) => {
            if (
              (
                await budgetActions.save(
                  category,
                  limit,
                  dialog.budget.category ? dialog.budget : undefined,
                )
              ).ok
            )
              onClose();
          }}
          onRemove={
            dialog.budget.category
              ? () => onChange({ type: "delete-budget", budget: dialog.budget })
              : undefined
          }
        />
      );
    case "delete-budget":
      return (
        <ConfirmDialog
          title={`Remove ${dialog.budget.category} budget?`}
          confirmLabel="Remove budget"
          busy={busy}
          onClose={() => onChange({ type: "budget", budget: dialog.budget })}
          onConfirm={async () => {
            if ((await budgetActions.remove(dialog.budget)).ok) onClose();
          }}
        >
          This removes the monthly INR limit for {dialog.budget.category}. Your
          transactions and actual spending remain available.
        </ConfirmDialog>
      );
    case "clear-budgets":
      return (
        <ConfirmDialog
          title="Clear all budget limits?"
          confirmLabel="Clear budget limits"
          busy={busy}
          onClose={onClose}
          onConfirm={async () => {
            if ((await budgetActions.clear(dialog.budgets)).ok) onClose();
          }}
        >
          Remove all {dialog.budgets.length} saved monthly category limits. Your
          transactions and actual spending remain available.
        </ConfirmDialog>
      );
    case "sign-in":
      return <SignInDialog busy={busy} onClose={onClose} />;
    case "import":
      return (
        <CsvImportDialog
          transactions={dialog.transactions}
          busy={busy}
          onClose={onClose}
          onConfirm={async () => {
            if ((await actions.importTransactions(dialog.transactions)).ok)
              onClose();
          }}
        />
      );
    case "delete":
      return (
        <ConfirmDialog
          title="Delete this transaction?"
          confirmLabel="Delete transaction"
          cancelLabel="Keep transaction"
          busy={busy}
          onClose={onClose}
          onConfirm={async () => {
            if ((await actions.deleteTransaction(dialog.transaction)).ok)
              onClose();
          }}
        >
          Remove {transactionMoney(dialog.transaction)} at{" "}
          {dialog.transaction.merchant} from your records? This cannot be
          undone.
        </ConfirmDialog>
      );
    case "reset":
      return (
        <ConfirmDialog
          title="Reset demo workspace?"
          confirmLabel="Reset demo"
          onClose={onClose}
          onConfirm={() => {
            actions.resetDemo();
            onClose();
          }}
        >
          This removes all changes to demo expenses, rules, and budgets in this
          browser and restores the sample dataset.
        </ConfirmDialog>
      );
  }
}
