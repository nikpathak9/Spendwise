"use client";
import Modal from "@/components/ui/modal";
import type { BulkReviewPlan } from "@/types/bulk-review";
import type { PaymentSourceRule } from "@/types/payment-source";
import { paymentIdentityLabel } from "@/lib/expenses/payment-display";
import { transactionMoney } from "@/lib/currency";
import { displayDate } from "@/lib/dates";
export default function BulkReviewPreview({
  plan,
  busy,
  sourceRules,
  onClose,
  onApply,
}: {
  plan: BulkReviewPlan;
  busy: boolean;
  sourceRules: PaymentSourceRule[];
  onClose: () => void;
  onApply: () => void;
}) {
  const confirmed = plan.changes.filter(
    (change) => !change.after.review,
  ).length;
  return (
    <Modal title="Preview review changes" onClose={busy ? () => {} : onClose}>
      <div className="bulk-review-preview">
        <p>
          {plan.changes.length} payments will change · {confirmed} will be
          confirmed · {plan.entries.length - plan.changes.length} unchanged.
        </p>
        <p className="source-note">
          Amounts, dates, recipients and paid-using details stay as shown.
          Uncertain payments remain available for individual review.
        </p>
        <ul>
          {plan.entries.map(({ before, after, note, changed }) => (
            <li key={before.id}>
              <div>
                <strong>
                  {before.merchant} · {transactionMoney(before)}
                </strong>
                <small>
                  {displayDate(before.date)} · {before.kind} ·{" "}
                  {paymentIdentityLabel(before, sourceRules)}
                </small>
              </div>
              <p>
                Category:{" "}
                {before.category === after.category
                  ? before.category
                  : `${before.category} → ${after.category}`}
              </p>
              <p className={!changed ? "muted" : ""}>{note}</p>
            </li>
          ))}
        </ul>
      </div>
      <div className="modal-actions">
        <button className="button secondary" disabled={busy} onClick={onClose}>
          Back
        </button>
        <button
          className="button primary"
          disabled={busy || !plan.changes.length}
          onClick={onApply}
        >
          {busy
            ? "Applying…"
            : `Apply ${plan.changes.length} ${plan.changes.length === 1 ? "change" : "changes"}`}
        </button>
      </div>
    </Modal>
  );
}
