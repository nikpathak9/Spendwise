"use client";
import Modal from "@/components/ui/modal";
import { transactionMoney } from "@/lib/currency";
import type { Transaction } from "@/lib/domain";
import { preferredMergeRecords } from "@/lib/expenses/duplicates";
import { useDuplicateMergeForm } from "@/hooks/use-duplicate-merge-form";

export default function DuplicateMergeDialog({
  first,
  second,
  busy,
  onClose,
  onMerge,
}: {
  first: Transaction;
  second: Transaction;
  busy: boolean;
  onClose: () => void;
  onMerge: (category: string) => void;
}) {
  const [kept, removed] = preferredMergeRecords(first, second);
  const form = useDuplicateMergeForm(first, second);
  return (
    <Modal title="Count these as one payment?" onClose={onClose}>
      <p className="modal-description">
        Retain the {kept.source} record for <strong>{kept.merchant}</strong>.
        The {removed.source} entry stays in merge history and can be restored.
      </p>
      <div className="duplicate-merge-impact">
        <span>
          Counted before{" "}
          <strong>
            {transactionMoney({
              ...first,
              amount: first.amount + second.amount,
            })}
          </strong>
        </span>
        <span>
          Counted after <strong>{transactionMoney(kept)}</strong>
        </span>
      </div>
      <label className="field">
        Category to keep
        <select
          value={form.category}
          onChange={(event) => form.setCategory(event.target.value)}
        >
          {form.categories.map((category) => (
            <option key={category}>{category}</option>
          ))}
        </select>
      </label>
      <p className="source-note">
        Payment amounts, dates, references and original emails are preserved.
        This pair will contribute one payment to totals, budgets and exports.
        Undo is available in Duplicates → Merged.
      </p>
      <div className="modal-actions">
        <button className="button secondary" onClick={onClose}>
          Cancel
        </button>
        <button
          className="button primary"
          disabled={busy}
          onClick={() => onMerge(form.category)}
        >
          Merge these payments
        </button>
      </div>
    </Modal>
  );
}
