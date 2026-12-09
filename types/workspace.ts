import type { Budget, Rule, Transaction } from "@/lib/domain";
import type { PaymentSourceRule } from "./payment-source";
import type { BulkReviewPlan } from "./bulk-review";

export type WorkspaceTab =
  | "Overview"
  | "Bank accounts"
  | "Credit cards"
  | "Spending"
  | "Transactions"
  | "Review inbox"
  | "Duplicates"
  | "Budgets"
  | "Connections";
export type WorkspaceUser = { id: string; email?: string; name?: string };
export type WorkspacePeriod = {
  month: string;
  setMonth: (month: string) => void;
  shiftMonth: (offset: number) => void;
};
export type GmailConnection = {
  id: string;
  email: string;
  last_sync: string | null;
  last_auto_sync?: string | null;
  auto_sync_attempted_at?: string | null;
  auto_sync_retry_after?: string | null;
  autoSyncPending?: boolean;
  hasMore: boolean;
};
export type GmailSyncMode = "latest" | "history";
export type GmailMonthImportResult = {
  scanId: string;
  checked: number;
  imported: number;
  skipped: number;
  autoCategorized: number;
  needsReview: number;
  cardDetailsUpdated: number;
  nextPageToken: string | null;
};
export type GmailCardReadResult = {
  checked: number;
  updated: number;
  identified: number;
  unresolved: number;
  unavailable: number;
  hasMore: boolean;
  cursor: string | null;
};
export type GmailReprocessResult = {
  processed: number;
  updated: number;
  categorized: number;
  unavailable: number;
  clearedReview: number;
  hasMore: boolean;
  cursor: string | null;
};
export type GmailSyncResult = {
  imported: number;
  skipped: number;
  autoCategorized: number;
  needsReview: number;
  cardDetailsUpdated: number;
  hasMore: boolean;
};
export type WorkspaceSnapshot = {
  items: Transaction[];
  budgets: Budget[];
  rules: Rule[];
  paymentSources?: PaymentSourceRule[];
};
export type Notify = (message: string) => void;
export type CategorySpending = { name: string; value: number; count: number };
export type MerchantSpending = {
  key: string;
  name: string;
  value: number;
  count: number;
  categories: string[];
};
export type MerchantSelection = { key: string; name: string };
export type DailySpending = { day: number; spent: number };
export type WorkspaceDialog =
  | { type: "bulk-review"; plan: BulkReviewPlan; owner: string }
  | { type: "transaction"; transaction: Partial<Transaction> }
  | { type: "budget"; budget: Budget }
  | { type: "delete-budget"; budget: Budget }
  | { type: "clear-budgets"; budgets: Budget[] }
  | { type: "duplicate-merge"; first: Transaction; second: Transaction }
  | { type: "sign-in" }
  | { type: "import"; transactions: Transaction[] }
  | { type: "delete"; transaction: Transaction }
  | { type: "reset" }
  | null;
