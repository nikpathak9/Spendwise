"use client";
import { ArrowLeftRight, CreditCard, MoreHorizontal } from "lucide-react";
import { type Transaction } from "@/lib/domain";
import { currencyOf, isInr, transactionMoney } from "@/lib/currency";
import { paymentIdentityLabel } from "@/lib/expenses/payment-display";
import { displayDate, displayTime } from "@/lib/dates";
import { transactionReceiptTimestamp } from "@/lib/expenses/transaction-order";
import CategoryIcon from "@/components/ui/category-icon";
import { paymentChannel } from "@/lib/expenses/payment-sources";
import type { PaymentSourceRule } from "@/types/payment-source";
export default function TransactionRow({
  transaction: t,
  onEdit,
  sourceRules = [],
}: {
  transaction: Transaction;
  onEdit: (transaction: Transaction) => void;
  sourceRules?: PaymentSourceRule[];
}) {
  const receivedAt = transactionReceiptTimestamp(t);
  return (
    <tr key={t.id}>
      <td className="transaction-merchant-cell">
        <button className="merchant-button" onClick={() => onEdit(t)}>
          <CategoryIcon category={t.category} />
          <span>
            <strong>{t.merchant}</strong>
            <small className="transaction-funding">
              {paymentIdentityLabel(t, sourceRules)}
            </small>
            {!paymentIdentityLabel(t, sourceRules).includes(
              paymentChannel(t, sourceRules),
            ) && (
              <small className="compact-payment-method">
                {paymentChannel(t, sourceRules)}
              </small>
            )}
            {(t.receipt?.contact.upiId || t.receipt?.contact.email) && (
              <small>
                {t.receipt.contact.upiId || t.receipt.contact.email}
              </small>
            )}
          </span>
        </button>
      </td>
      <td className="transaction-category-cell">
        <button
          type="button"
          onClick={() => onEdit(t)}
          aria-label={`Edit category for ${t.merchant}`}
          className={`category-chip ${t.review ? "needs-review" : ""}`}
        >
          {t.review && <span className="tiny-dot" />}
          {t.category === "Uncategorized" ? "Choose category" : t.category}
        </button>
      </td>
      <td className="transaction-method-cell">
        <span className="method">
          {/card/i.test(paymentChannel(t, sourceRules)) ? (
            <CreditCard size={15} />
          ) : (
            <ArrowLeftRight size={15} />
          )}{" "}
          {paymentChannel(t, sourceRules)}
        </span>
        {!isInr(t) && (
          <small className="currency-badge">{currencyOf(t)} payment</small>
        )}
      </td>
      <td className="muted nowrap transaction-date-cell">
        {displayDate(t.date)}
        {receivedAt !== undefined && (
          <time
            className="transaction-time"
            dateTime={new Date(receivedAt).toISOString()}
            title="Payment alert received in Gmail (India time)"
          >
            Email · {displayTime(receivedAt)} IST
          </time>
        )}
      </td>
      <td
        className={`amount money ${t.kind === "refund" || t.kind === "income" ? "positive" : ""}`}
      >
        {t.kind === "income" || t.kind === "refund"
          ? "+"
          : t.kind === "transfer"
            ? ""
            : "−"}
        {transactionMoney(t)}
        <small>{t.kind !== "expense" ? t.kind : ""}</small>
      </td>
      <td className="transaction-actions-cell">
        <button
          className="icon-button"
          aria-label={`Edit ${t.merchant}`}
          onClick={() => onEdit(t)}
        >
          <MoreHorizontal size={18} />
        </button>
      </td>
    </tr>
  );
}
