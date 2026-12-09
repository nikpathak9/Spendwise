export type TransactionReviewReason =
  | "uncategorized"
  | "unknown-merchant"
  | "category-suggestion"
  | "multiple-payments"
  | "payment-evidence"
  | "details-mismatch"
  | "restored"
  | "awaiting-confirmation";

export type ReviewDecision = "automatic" | "user";
