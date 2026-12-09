import type { Rule, Transaction } from "../domain";
import { currencyOf, toMinorUnits } from "../currency";
import { isInvalidPaymentMerchant } from "../email/merchant";
import { categorySuggestion } from "./categorization";
import { isActiveTransaction } from "./visibility";
import { merchantIdentity } from "./merchant-summary";
import { reviewReasonLabels } from "./review-policy";
import type { TransactionReviewReason } from "../../types/transaction-review";
import type {
  BulkReviewOptions,
  BulkReviewPlan,
  ReviewGroup,
} from "../../types/bulk-review";

export const bulkReviewLimit = 50;
const individualReasons = new Set<TransactionReviewReason>([
  "unknown-merchant",
  "multiple-payments",
  "payment-evidence",
  "details-mismatch",
  "restored",
]);
export function bulkConfirmationIssue(item: Transaction): string | null {
  if (!item.review || !isActiveTransaction(item))
    return "This payment is no longer awaiting review.";
  const specific = item.reviewReasons?.find((reason) =>
    individualReasons.has(reason),
  );
  if (specific) return reviewReasonLabels[specific];
  if (item.importReview?.status === "kept")
    return "Restored payments need an individual check.";
  if (
    isInvalidPaymentMerchant(item.merchant) ||
    merchantIdentity(item).key.startsWith("unknown:")
  )
    return "Check the recipient individually.";
  if (!Number.isSafeInteger(item.amount) || item.amount <= 0)
    return "Check the payment amount individually.";
  const card = item.receipt?.cardIdentity;
  if (
    card?.status === "ambiguous" ||
    card?.status === "unverified" ||
    ((item.method === "Card" || card?.method === "Card") &&
      (card?.status !== "identified" ||
        !card.issuer ||
        !/^[0-9]{4}$/.test(card.last4 || "") ||
        !card.type))
  )
    return "Check the card identity individually.";
  if (item.source === "Gmail") {
    const evidence = item.receipt?.assessment;
    if (!evidence || evidence.status !== "payment" || evidence.multiplePayments)
      return "The email needs an individual payment check.";
    try {
      if (
        evidence.kind !== item.kind ||
        currencyOf(evidence) !== currencyOf(item) ||
        toMinorUnits(evidence.amount, currencyOf(evidence)) !== item.amount
      )
        return "The amount, currency or payment type differs from the email.";
    } catch {
      return "The email amount needs an individual check.";
    }
  }
  return null;
}
export function reviewReasons(item: Transaction): string[] {
  const reasons = (item.reviewReasons || [])
    .filter(
      (reason) =>
        !["uncategorized", "category-suggestion"].includes(reason) ||
        item.category.toLowerCase() === "uncategorized" ||
        reason === "category-suggestion",
    )
    .map((reason) => reviewReasonLabels[reason]);
  if (
    item.category.toLowerCase() === "uncategorized" &&
    !reasons.includes(reviewReasonLabels.uncategorized)
  )
    reasons.unshift(reviewReasonLabels.uncategorized);
  const issue = bulkConfirmationIssue(item);
  if (issue && !reasons.includes(issue)) reasons.push(issue);
  return reasons.length
    ? reasons
    : ["Confirm the category and payment details."];
}
export function groupReviewItems(
  items: Transaction[],
  mode: "merchant" | "reason",
): ReviewGroup[] {
  const groups = new Map<string, ReviewGroup>();
  for (const item of items.filter(
    (item) => item.review && isActiveTransaction(item),
  )) {
    const reasons = reviewReasons(item);
    const identity = merchantIdentity(item);
    const primaryReason =
      bulkConfirmationIssue(item) ||
      (item.category.trim().toLowerCase() === "uncategorized"
        ? "Choose a category"
        : "Confirm category and payment");
    const key = mode === "merchant" ? identity.key : primaryReason;
    const group = groups.get(key) || {
      key,
      name: mode === "merchant" ? identity.name : primaryReason,
      reasons: [],
      items: [],
    };
    group.items.push(item);
    group.reasons = [...new Set([...group.reasons, ...reasons])];
    groups.set(key, group);
  }
  return [...groups.values()].sort(
    (a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name),
  );
}
function hasCategory(category: string) {
  return (
    Boolean(category.trim()) &&
    category.trim().toLowerCase() !== "uncategorized"
  );
}
export function createBulkReviewPlan(
  items: Transaction[],
  options: BulkReviewOptions,
  rules: Rule[],
): BulkReviewPlan {
  if (
    !items.length ||
    items.length > bulkReviewLimit ||
    new Set(items.map((item) => item.id)).size !== items.length
  )
    throw new Error(
      `Select between 1 and ${bulkReviewLimit} different payments.`,
    );
  const category = options.category?.trim() || "";
  if (
    options.action === "category" &&
    (!hasCategory(category) || category.length > 80)
  )
    throw new Error("Choose a category of 1–80 characters.");
  const entries = items.map((before) => {
    if (!before.review || !isActiveTransaction(before))
      throw new Error(
        "A selected payment is no longer awaiting review. Refresh and select again.",
      );
    let nextCategory = before.category;
    let note = "Category retained.";
    if (options.action === "category") nextCategory = category;
    if (options.action === "rules") {
      const suggestion = categorySuggestion(before.merchant, rules);
      if (suggestion.source !== "rule" || suggestion.confidence !== "high")
        return {
          before,
          after: before,
          changed: false,
          note: "No saved merchant rule. Left unchanged.",
        };
      nextCategory = suggestion.category;
    }
    if (!hasCategory(nextCategory) && options.action !== "confirm")
      throw new Error("Choose a valid category.");
    if (nextCategory.length > 80)
      throw new Error("Category names must be 80 characters or fewer.");
    const issue = bulkConfirmationIssue(before);
    const confirm =
      (options.action === "confirm" || options.confirm) &&
      !issue &&
      hasCategory(nextCategory);
    let after = before;
    if (nextCategory !== before.category) {
      const reasons = (before.reviewReasons || []).filter(
        (reason) =>
          ![
            "uncategorized",
            "category-suggestion",
            "awaiting-confirmation",
          ].includes(reason),
      );
      after = {
        ...before,
        category: nextCategory,
        reviewReasons: reasons.length ? reasons : ["awaiting-confirmation"],
      };
    }
    if (confirm)
      after = {
        ...after,
        review: false,
        reviewDecision: "user",
        reviewReasons: [],
      };
    if (confirm) note = "Confirmed and removed from Review.";
    else if (options.action === "confirm" || options.confirm)
      note = `Stays in Review: ${issue || "Choose a category before confirming."}`;
    else
      note =
        nextCategory !== before.category
          ? "Category updated; stays in Review."
          : "No change; stays in Review.";
    return {
      before,
      after,
      changed: JSON.stringify(before) !== JSON.stringify(after),
      note,
    };
  });
  return {
    entries,
    changes: entries
      .filter((entry) => entry.changed)
      .map(({ before, after }) => ({ before, after })),
  };
}
export function applyBulkReviewPlan(
  items: Transaction[],
  plan: BulkReviewPlan,
): Transaction[] {
  const current = new Map(items.map((item) => [item.id, item]));
  for (const { before } of plan.changes) {
    if (JSON.stringify(current.get(before.id)) !== JSON.stringify(before))
      throw new Error(
        "A payment changed after the preview. Close it and preview again.",
      );
  }
  const changes = new Map(
    plan.changes.map((change) => [change.before.id, change.after]),
  );
  return items.map((item) => changes.get(item.id) || item);
}
