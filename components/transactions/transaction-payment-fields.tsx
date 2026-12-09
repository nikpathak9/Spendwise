"use client";
import type { Transaction } from "@/lib/domain";

export default function TransactionPaymentFields({
  value,
  method,
  onMethodChange,
}: {
  value: Partial<Transaction>;
  method: Transaction["method"];
  onMethodChange: (method: Transaction["method"]) => void;
}) {
  return (
    <>
      <div className="form-row">
        <label className="field">
          Payment method
          <select
            name="method"
            value={method}
            onChange={(event) =>
              onMethodChange(event.target.value as Transaction["method"])
            }
          >
            {["UPI", "Card", "Bank transfer", "Cash"].map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Transaction type
          <select name="kind" defaultValue={value.kind || "expense"}>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
            <option value="refund">Refund</option>
            <option value="transfer">Own-account transfer / card bill</option>
          </select>
        </label>
      </div>
      {method === "Card" && (
        <label className="field">
          Card type
          <select name="cardType" defaultValue={value.cardType || ""}>
            <option value="">Unknown</option>
            <option value="debit">Debit card</option>
            <option value="credit">Credit card</option>
          </select>
        </label>
      )}
      {method === "UPI" && (
        <label className="field">
          Your UPI ID{" "}
          <span className="muted">(optional, not the recipient's)</span>
          <input
            name="payerUpiId"
            defaultValue={value.payerUpiId || ""}
            placeholder="Your own UPI ID, if known"
            maxLength={150}
          />
        </label>
      )}
    </>
  );
}
