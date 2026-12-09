import { ReceiptText } from "lucide-react";

export default function TransactionResultsHeading({
  count,
}: {
  count: number;
}) {
  return (
    <div className="transaction-results-heading">
      <span className="transaction-results-icon">
        <ReceiptText size={19} aria-hidden="true" />
      </span>
      <div>
        <h2>Payment history</h2>
        <p>
          {count} matching {count === 1 ? "record" : "records"}
        </p>
      </div>
      <span className="transaction-results-hint">
        Select a payment to view or edit
      </span>
    </div>
  );
}
