"use client";
import { ChevronDown } from "lucide-react";
import type { Transaction } from "@/lib/domain";
import type { ReviewGroup } from "@/types/bulk-review";
import type { PaymentSourceRule } from "@/types/payment-source";
import { bulkConfirmationIssue } from "@/lib/expenses/bulk-review";
import ReviewSelectionCheckbox from "./review-selection-checkbox";
import ReviewPaymentRow from "./review-payment-row";
export default function ReviewGroupCard({
  group,
  selected,
  busy,
  sourceRules,
  onSelect,
  onEdit,
}: {
  group: ReviewGroup;
  selected: string[];
  busy: boolean;
  sourceRules: PaymentSourceRule[];
  onSelect: (ids: string[]) => void;
  onEdit: (item: Transaction) => void;
}) {
  const count = group.items.filter((item) => selected.includes(item.id)).length;
  const eligible = group.items.filter(
    (item) => !bulkConfirmationIssue(item),
  ).length;
  return (
    <article className="panel review-group-card">
      <div className="review-group-selection">
        <ReviewSelectionCheckbox
          label={`Select group: ${group.name}`}
          checked={count === group.items.length}
          mixed={count > 0 && count < group.items.length}
          disabled={busy}
          onChange={() => onSelect(group.items.map((item) => item.id))}
        />
        <span>{count ? `${count} selected` : "Select group"}</span>
      </div>
      <details>
        <summary>
          <span className="review-group-avatar" aria-hidden="true">
            {Array.from(group.name)[0]?.toUpperCase() || "?"}
          </span>
          <div className="review-group-description">
            <h2>{group.name}</h2>
            <p>
              {group.items.length}{" "}
              {group.items.length === 1 ? "payment" : "payments"} · {eligible}{" "}
              with clear payment details
            </p>
            <small>
              {group.reasons.slice(0, 2).join(" ")}
              {group.reasons.length > 2 ? " More reasons inside." : ""}
            </small>
          </div>
          <ChevronDown size={18} aria-hidden="true" />
        </summary>
        <ul>
          {group.items.map((item) => (
            <ReviewPaymentRow
              key={item.id}
              item={item}
              selected={selected.includes(item.id)}
              busy={busy}
              sourceRules={sourceRules}
              onSelect={() => onSelect([item.id])}
              onEdit={onEdit}
            />
          ))}
        </ul>
      </details>
    </article>
  );
}
