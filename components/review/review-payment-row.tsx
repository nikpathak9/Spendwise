"use client";
import type { Transaction } from "@/lib/domain";
import type { PaymentSourceRule } from "@/types/payment-source";
import { transactionMoney } from "@/lib/currency";
import { displayDate } from "@/lib/dates";
import { paymentIdentityLabel } from "@/lib/expenses/payment-display";
import {
  bulkConfirmationIssue,
  reviewReasons,
} from "@/lib/expenses/bulk-review";
import ReviewSelectionCheckbox from "./review-selection-checkbox";
export default function ReviewPaymentRow({
  item,
  selected,
  busy,
  sourceRules,
  onSelect,
  onEdit,
}: {
  item: Transaction;
  selected: boolean;
  busy: boolean;
  sourceRules: PaymentSourceRule[];
  onSelect: () => void;
  onEdit: (item: Transaction) => void;
}) {
  const issue = bulkConfirmationIssue(item);
  return (
    <li className="review-payment-row">
      <ReviewSelectionCheckbox
        label={`Select ${item.merchant}, ${displayDate(item.date)}, ${transactionMoney(item)}`}
        checked={selected}
        disabled={busy}
        onChange={onSelect}
      />
      <div className="review-payment-main">
        <button
          className="text-button"
          onClick={() => onEdit(item)}
          disabled={busy}
        >
          {item.merchant}
        </button>
        <small>
          {displayDate(item.date)} · {paymentIdentityLabel(item, sourceRules)}
        </small>
        <small>
          {item.receipt?.contact.upiId || item.receipt?.contact.email}
        </small>
        <p>{reviewReasons(item).join(" ")}</p>
        {issue && (
          <span className="review-individual-label">
            Individual confirmation needed
          </span>
        )}
      </div>
      <div className="review-payment-amount">
        <strong>{transactionMoney(item)}</strong>
        <small>
          {item.category} · {item.kind}
        </small>
        <button
          className="text-button"
          onClick={() => onEdit(item)}
          disabled={busy}
        >
          Review individually
        </button>
      </div>
    </li>
  );
}
