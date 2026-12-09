import type { Transaction } from "../lib/domain";

export type BulkReviewOptions = {
  action: "category" | "rules" | "confirm";
  category?: string;
  confirm: boolean;
};
export type BulkReviewEntry = {
  before: Transaction;
  after: Transaction;
  note: string;
  changed: boolean;
};
export type BulkReviewPlan = {
  entries: BulkReviewEntry[];
  changes: { before: Transaction; after: Transaction }[];
};
export type ReviewGroup = {
  key: string;
  name: string;
  reasons: string[];
  items: Transaction[];
};
