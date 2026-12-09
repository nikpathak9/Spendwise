"use client";
import type { Transaction } from "@/lib/domain";
import { transactionMoney } from "@/lib/currency";
import { displayDate, displayTime } from "@/lib/dates";
import { transactionReceiptTimestamp } from "@/lib/expenses/transaction-order";
import {
  paymentChannel,
  paymentSourceName,
} from "@/lib/expenses/payment-sources";
import type { PaymentSourceRule } from "@/types/payment-source";

export default function DuplicateRecord({
  transaction,
  sourceRules,
  onEdit,
}: {
  transaction: Transaction;
  sourceRules: PaymentSourceRule[];
  onEdit: (transaction: Transaction) => void;
}) {
  const receivedAt = transactionReceiptTimestamp(transaction);
  return (
    <article className="duplicate-record">
      <span className="duplicate-origin">
        {transaction.source}
        {transaction.review ? " · awaiting review" : ""}
      </span>
      <h3>{transaction.merchant}</h3>
      <strong>{transactionMoney(transaction)}</strong>
      <dl>
        <div>
          <dt>Date</dt>
          <dd>
            {displayDate(transaction.date)} {transaction.date.slice(0, 4)}
            {receivedAt !== undefined
              ? ` · email ${displayTime(receivedAt)} IST`
              : ""}
          </dd>
        </div>
        <div>
          <dt>Category</dt>
          <dd>{transaction.category}</dd>
        </div>
        <div>
          <dt>Paid via</dt>
          <dd>{paymentChannel(transaction, sourceRules)}</dd>
        </div>
        <div>
          <dt>Account</dt>
          <dd>{paymentSourceName(transaction, sourceRules)}</dd>
        </div>
        <div>
          <dt>Reference / UTR</dt>
          <dd>{transaction.reference || "Not provided"}</dd>
        </div>
        {transaction.receipt?.inboxEmail && (
          <div>
            <dt>Inbox</dt>
            <dd>{transaction.receipt.inboxEmail}</dd>
          </div>
        )}
      </dl>
      <button
        type="button"
        className="text-button"
        onClick={() => onEdit(transaction)}
      >
        View payment details
      </button>
    </article>
  );
}
