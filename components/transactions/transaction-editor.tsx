"use client";
import { today, type Transaction, type Rule } from "@/lib/domain";
import Modal from "@/components/ui/modal";
import { useTransactionForm } from "@/hooks/use-transaction-form";
import { usePaymentReceipt } from "@/hooks/use-payment-receipt";
import PaymentEmailDetails from "./payment-email-details";
import type { PaymentReceipt } from "@/types/payment-receipt";
import TransactionReviewNotice from "./transaction-review-notice";
import TransactionPaymentFields from "./transaction-payment-fields";
import { currencies, currencyOf, decimalAmount } from "@/lib/currency";
export default function TransactionEditor({
  value,
  allCategories,
  rules,
  busy,
  onClose,
  onSave,
  onDelete,
  onExclude,
}: {
  value: Partial<Transaction>;
  allCategories: string[];
  rules: Rule[];
  busy: boolean;
  onClose: () => void;
  onSave: (t: Transaction, remember: boolean) => void;
  onDelete: (t: Transaction) => void;
  onExclude: (transaction: Transaction, receipt?: PaymentReceipt) => void;
}) {
  const details = usePaymentReceipt(value);
  const { category, setCategory, method, setMethod, error, submit, suggest } =
    useTransactionForm(
      { ...value, receipt: details.receipt ?? value.receipt },
      rules,
      onSave,
    );
  return (
    <Modal
      title={value.id ? "Transaction details" : "Add an expense"}
      onClose={onClose}
    >
      <form onSubmit={submit}>
        <TransactionReviewNotice transaction={value} />
        {value.source === "Gmail" && (
          <PaymentEmailDetails
            receipt={details.receipt}
            reference={value.reference}
            loading={details.loading}
            error={details.error}
            onRetry={details.retry}
          />
        )}
        <div className="form-row">
          <label className="field">
            Amount
            <input
              name="amount"
              inputMode="decimal"
              defaultValue={
                value.amount
                  ? decimalAmount(value.amount, currencyOf(value))
                  : ""
              }
              placeholder="0.00"
              required
              autoFocus={value.source !== "Gmail"}
            />
          </label>
          <label className="field">
            Currency
            <select name="currency" defaultValue={currencyOf(value)}>
              {currencies.map((currency) => (
                <option key={currency} value={currency}>
                  {currency}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="field">
          Date
          <input
            name="date"
            type="date"
            max={today()}
            defaultValue={value.date || today()}
            required
          />
        </label>
        <label className="field">
          Merchant or recipient
          <input
            name="merchant"
            defaultValue={value.merchant || ""}
            placeholder="e.g. BigBasket"
            required
            maxLength={120}
            onBlur={(event) => suggest(event.target.value)}
          />
        </label>
        <label className="field">
          Category
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            list="expense-categories"
            required
            maxLength={60}
          />
          <datalist id="expense-categories">
            {allCategories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <TransactionPaymentFields
          value={value}
          method={method}
          onMethodChange={setMethod}
        />
        <label className="field">
          Account label
          <input
            name="account"
            defaultValue={value.account || ""}
            placeholder="e.g. HDFC •• 1234"
            maxLength={100}
          />
        </label>
        <label className="field">
          Transaction reference <span className="muted">(optional)</span>
          <input
            name="reference"
            defaultValue={value.reference || ""}
            maxLength={100}
            placeholder="UPI reference / UTR"
          />
        </label>
        <label className="checkbox-label">
          <input name="remember" type="checkbox" /> Use this category for future
          payments to this merchant
        </label>
        {value.source && (
          <p className="source-note">
            Source: {value.source}
            {value.source === "Gmail"
              ? " · Date reflects email arrival; verify against the payment receipt."
              : ""}
          </p>
        )}
        {value.source === "Gmail" && value.id && (
          <div className="import-exclusion-action">
            <p>
              Not a real payment? Exclude this email from spending. You can
              restore it later in Connections.
            </p>
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={() => onExclude(value as Transaction, details.receipt)}
            >
              Exclude from spending
            </button>
          </div>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          {value.id && (
            <button
              type="button"
              className="text-button delete-button"
              disabled={busy}
              onClick={() => onDelete(value as Transaction)}
            >
              Delete
            </button>
          )}
          <button type="button" className="button secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" disabled={busy}>
            {value.review ? "Confirm transaction" : "Save transaction"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
