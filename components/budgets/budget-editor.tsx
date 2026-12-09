"use client";
import { useState } from "react";
import { toPaise, type Budget } from "@/lib/domain";
import { errorMessage } from "@/lib/errors";
import Modal from "@/components/ui/modal";
type BudgetEditorProps = {
  budget: Budget;
  allCategories: string[];
  busy: boolean;
  onClose: () => void;
  onSave: (category: string, limit: number) => void;
  onRemove?: () => void;
};
export default function BudgetEditor({
  budget,
  allCategories,
  busy,
  onClose,
  onSave,
  onRemove,
}: BudgetEditorProps) {
  const [error, setError] = useState("");
  return (
    <Modal
      title={budget.category ? "Edit category budget" : "New category budget"}
      onClose={onClose}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          try {
            const category = String(data.get("category")).trim();
            if (!category) throw new Error("Category is required.");
            onSave(category, toPaise(String(data.get("limit"))));
          } catch (error) {
            setError(errorMessage(error));
          }
        }}
      >
        <label className="field">
          Category
          <input
            name="category"
            list="budget-categories"
            defaultValue={budget.category}
            required
            maxLength={60}
            readOnly={Boolean(budget.category)}
          />
          <datalist id="budget-categories">
            {allCategories.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
        </label>
        <label className="field">
          Monthly limit (₹)
          <input
            name="limit"
            inputMode="decimal"
            defaultValue={budget.limit ? budget.limit / 100 : ""}
            required
            placeholder="5,000"
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          {onRemove && (
            <button
              type="button"
              className="text-button"
              disabled={busy}
              onClick={onRemove}
            >
              Remove budget
            </button>
          )}
          <button type="button" className="button secondary" onClick={onClose}>
            Cancel
          </button>
          <button disabled={busy} className="button primary">
            Save budget
          </button>
        </div>
      </form>
    </Modal>
  );
}
