"use client";
import { type Transaction } from "@/lib/domain";
import { transactionMoney } from "@/lib/currency";
import Modal from "@/components/ui/modal";
type CsvImportDialogProps = {
  transactions: Transaction[];
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
};
export default function CsvImportDialog({
  transactions,
  busy,
  onClose,
  onConfirm,
}: CsvImportDialogProps) {
  return (
    <Modal title="Review your CSV import" onClose={onClose}>
      <p className="modal-description">
        {transactions.length} transactions found. Exact reference matches will
        be skipped. Entries without references may need manual duplicate review.
      </p>
      <div className="import-preview">
        {transactions.slice(0, 5).map((transaction) => (
          <div key={transaction.id}>
            <span>
              {transaction.merchant}
              <small>
                {transaction.date} · {transaction.category}
              </small>
            </span>
            <strong>{transactionMoney(transaction)}</strong>
          </div>
        ))}
      </div>
      <div className="modal-actions">
        <button className="button secondary" onClick={onClose}>
          Cancel
        </button>
        <button className="button primary" disabled={busy} onClick={onConfirm}>
          Import {transactions.length} transactions
        </button>
      </div>
    </Modal>
  );
}
