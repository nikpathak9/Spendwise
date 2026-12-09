"use client";
import { type Transaction } from "@/lib/domain";
import { transactionMoney } from "@/lib/currency";
import { displayDate } from "@/lib/dates";

export default function DuplicateMergeHistory({
  removed,
  retained,
  busy,
  onUndo,
  onEdit,
}: {
  removed: Transaction;
  retained?: Transaction;
  busy: boolean;
  onUndo: (removed: Transaction) => void;
  onEdit: (transaction: Transaction) => void;
}) {
  return (
    <article className="panel duplicate-history">
      <div>
        <span className="duplicate-origin">
          Merged · {displayDate(removed.date)} {removed.date.slice(0, 4)}
        </span>
        <h2>
          {removed.merchant} · {transactionMoney(removed)}
        </h2>
        <p>
          {removed.source} record retained in history. Counted once through{" "}
          {retained?.merchant || removed.duplicateMerge?.keptAfter.merchant} (
          {retained?.source || removed.duplicateMerge?.keptAfter.source}).
        </p>
        <p>Later edits to the retained payment are preserved when undoing.</p>
      </div>
      <div className="duplicate-history-actions">
        {retained && (
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => onEdit(retained)}
          >
            View retained payment
          </button>
        )}
        <button
          className="button secondary"
          disabled={busy}
          onClick={() => onUndo(removed)}
        >
          Undo merge
        </button>
      </div>
    </article>
  );
}
