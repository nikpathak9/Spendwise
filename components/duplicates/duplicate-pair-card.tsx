"use client";
import type { Transaction } from "@/lib/domain";
import type { DuplicateCandidate } from "@/types/duplicate-review";
import type { PaymentSourceRule } from "@/types/payment-source";
import DuplicateRecord from "./duplicate-record";

export default function DuplicatePairCard({
  pair,
  sourceRules,
  busy,
  separated = false,
  onKeep,
  onMerge,
  onReopen,
  onEdit,
}: {
  pair: DuplicateCandidate;
  sourceRules: PaymentSourceRule[];
  busy: boolean;
  separated?: boolean;
  onKeep: (first: Transaction, second: Transaction) => void;
  onMerge: (pair: DuplicateCandidate) => void;
  onReopen: (first: Transaction, second: Transaction) => void;
  onEdit: (transaction: Transaction) => void;
}) {
  return (
    <section className="panel duplicate-pair">
      <div className="panel-heading">
        <div>
          <h2>
            {separated
              ? "Kept as separate payments"
              : pair.strength === "reference"
                ? "Matching payment reference"
                : "Possible duplicate"}
          </h2>
          <p>{pair.reasons.join(" · ")}</p>
        </div>
      </div>
      <div className="duplicate-comparison">
        <DuplicateRecord
          transaction={pair.first}
          sourceRules={sourceRules}
          onEdit={onEdit}
        />
        <DuplicateRecord
          transaction={pair.second}
          sourceRules={sourceRules}
          onEdit={onEdit}
        />
      </div>
      <div className="duplicate-actions">
        {separated ? (
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => onReopen(pair.first, pair.second)}
          >
            Reopen review
          </button>
        ) : (
          <>
            <p>
              Both are counted until you choose to merge. Repeated purchases can
              be valid.
            </p>
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => onKeep(pair.first, pair.second)}
            >
              Keep both
            </button>
            <button
              className="button primary"
              disabled={busy}
              onClick={() => onMerge(pair)}
            >
              Review merge
            </button>
          </>
        )}
      </div>
    </section>
  );
}
