import { suggestCategory, type Rule, type Transaction } from "../domain";
import { isInvalidPaymentMerchant } from "../email/merchant";
import { merchantIdentity } from "./merchant-summary";
import { currencyOf } from "../currency";

export function needsGmailRepair(transaction: Transaction): boolean {
  return (
    transaction.source === "Gmail" &&
    !transaction.duplicateMerge &&
    transaction.importReview?.status !== "excluded" &&
    transaction.review === true &&
    Boolean(transaction.messageId && transaction.connectionId)
  );
}

export function repairGmailCategory(
  existing: Transaction,
  parsed: Transaction | null,
  rules: Rule[],
): Transaction | null {
  if (!needsGmailRepair(existing) || !parsed) return null;
  const repairCategory = existing.category === "Uncategorized";
  const merchant =
    !repairCategory ||
    (parsed.merchant === "Unknown recipient" &&
      !isInvalidPaymentMerchant(existing.merchant))
      ? existing.merchant
      : parsed.merchant;
  const category = repairCategory
    ? suggestCategory(merchant, rules)
    : existing.category;
  const clearReview =
    existing.importReview?.status !== "kept" &&
    parsed.review === false &&
    parsed.reviewDecision === "automatic" &&
    existing.amount === parsed.amount &&
    currencyOf(existing) === currencyOf(parsed) &&
    existing.kind === parsed.kind &&
    category === parsed.category &&
    merchantIdentity({ ...existing, merchant }).key ===
      merchantIdentity(parsed).key;
  const reviewReasons =
    existing.importReview?.status !== "kept" &&
    parsed.review &&
    parsed.reviewReasons &&
    existing.amount === parsed.amount &&
    currencyOf(existing) === currencyOf(parsed) &&
    existing.kind === parsed.kind &&
    category === parsed.category &&
    merchantIdentity({ ...existing, merchant }).key ===
      merchantIdentity(parsed).key
      ? parsed.reviewReasons
      : existing.reviewReasons;
  const reasonsChanged =
    JSON.stringify(reviewReasons || []) !==
    JSON.stringify(existing.reviewReasons || []);
  if (
    merchant === existing.merchant &&
    category === existing.category &&
    !clearReview &&
    !reasonsChanged
  )
    return null;
  // Preserve payment details and assigned categories. Clear only a matching,
  // confidently categorized receipt; never auto-clear a restored exception.
  return {
    ...existing,
    merchant,
    category,
    ...(reviewReasons ? { reviewReasons } : {}),
    ...(clearReview
      ? {
          review: false,
          reviewReasons: [],
          reviewDecision: "automatic" as const,
        }
      : {}),
  };
}
