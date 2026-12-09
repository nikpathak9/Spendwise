"use client";
import type { Rule, Transaction } from "@/lib/domain";
import type { BulkReviewPlan } from "@/types/bulk-review";
import { useBulkReviewForm } from "@/hooks/use-bulk-review-form";
export default function BulkReviewToolbar({
  selected,
  rules,
  allCategories,
  busy,
  onClear,
  onPreview,
}: {
  selected: Transaction[];
  rules: Rule[];
  allCategories: string[];
  busy: boolean;
  onClear: () => void;
  onPreview: (plan: BulkReviewPlan) => void;
}) {
  const form = useBulkReviewForm(selected, rules, onPreview);
  return (
    <form className="panel bulk-review-toolbar" onSubmit={form.submit}>
      <div className="review-selection-heading">
        <strong>{selected.length} selected</strong>
        <button
          type="button"
          className="text-button"
          disabled={busy}
          onClick={onClear}
        >
          Clear selection
        </button>
      </div>
      <div className="bulk-review-fields">
        <label className="field">
          Action
          <select
            value={form.action}
            disabled={busy}
            onChange={(event) =>
              form.setAction(event.target.value as typeof form.action)
            }
          >
            <option value="category">Set category</option>
            <option value="rules">Apply saved merchant rules</option>
            <option value="confirm">Confirm payments</option>
          </select>
        </label>
        {form.action === "category" && (
          <label className="field">
            Category
            <input
              name="category"
              list="bulk-review-categories"
              placeholder="Choose or enter a category"
              maxLength={80}
              required
              disabled={busy}
            />
            <datalist id="bulk-review-categories">
              {allCategories
                .filter((category) => category !== "Uncategorized")
                .map((category) => (
                  <option key={category} value={category} />
                ))}
            </datalist>
          </label>
        )}
        <button className="button primary" disabled={busy || !selected.length}>
          Preview changes
        </button>
      </div>
      {form.action !== "confirm" && (
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={form.confirm}
            disabled={busy}
            onChange={(event) => form.setConfirm(event.target.checked)}
          />
          Also confirm eligible payments
        </label>
      )}
      <p className="review-toolbar-note">
        Uncertain amounts, recipients and card details remain in Review. You’ll
        see every proposed change before applying it.
      </p>
      {form.error && (
        <p className="form-error" role="alert">
          {form.error}
        </p>
      )}
    </form>
  );
}
