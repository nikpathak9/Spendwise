import type { Transaction } from "../domain";
import type { PaymentAssessment } from "../../types/email-assessment";
import type { TransactionReviewReason } from "../../types/transaction-review";
import type { CategorySuggestion } from "./categorization";
import { isInvalidPaymentMerchant } from "../email/merchant";

export const reviewReasonLabels: Record<TransactionReviewReason, string> = {
  uncategorized: "Choose a category for this payment.",
  "unknown-merchant": "The payment recipient could not be identified clearly.",
  "category-suggestion":
    "The category is a suggestion, not a saved rule or recognized merchant match.",
  "multiple-payments":
    "The email appears to describe more than one payment. Check the amount and transaction type.",
  "payment-evidence": "The original payment details need a manual check.",
  "details-mismatch":
    "The stored amount, category, or transaction type differs from the newly parsed receipt.",
  restored:
    "You restored this entry from Excluded emails. Check it before confirming.",
  "awaiting-confirmation": "Category updated. Confirm this payment when ready.",
};

export function transactionReview(
  transaction: Pick<Transaction, "merchant" | "category">,
  suggestion: CategorySuggestion,
  assessment: PaymentAssessment,
): Pick<Transaction, "review" | "reviewReasons" | "reviewDecision"> {
  const reasons: TransactionReviewReason[] = [];
  if (
    !transaction.category.trim() ||
    transaction.category.trim().toLowerCase() === "uncategorized"
  )
    reasons.push("uncategorized");
  else if (suggestion.confidence !== "high")
    reasons.push("category-suggestion");
  if (isInvalidPaymentMerchant(transaction.merchant))
    reasons.push("unknown-merchant");
  if (assessment.status !== "payment") reasons.push("payment-evidence");
  else if (assessment.multiplePayments) reasons.push("multiple-payments");
  return reasons.length
    ? { review: true, reviewReasons: reasons }
    : { review: false, reviewReasons: [], reviewDecision: "automatic" };
}
