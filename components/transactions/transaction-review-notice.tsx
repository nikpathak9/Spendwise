"use client";
import { Inbox, Check } from "lucide-react";
import type { Transaction } from "@/lib/domain";
import { reviewReasonLabels } from "@/lib/expenses/review-policy";

export default function TransactionReviewNotice({
  transaction,
}: {
  transaction: Partial<Transaction>;
}) {
  if (transaction.review)
    return (
      <div className="review-hint">
        <Inbox size={16} />
        <div>
          <strong>This payment needs a check</strong>
          {transaction.reviewReasons?.length ? (
            <ul>
              {transaction.reviewReasons.map((reason) => (
                <li key={reason}>{reviewReasonLabels[reason]}</li>
              ))}
            </ul>
          ) : (
            <p>
              Check the recipient, category and payment details, then confirm.
            </p>
          )}
        </div>
      </div>
    );
  if (
    transaction.source === "Gmail" &&
    transaction.reviewDecision === "automatic"
  )
    return (
      <div className="auto-category-note">
        <Check size={16} />
        <p>
          Automatically categorized from a recognized merchant or your saved
          rule. You can edit any detail.
        </p>
      </div>
    );
  return null;
}
