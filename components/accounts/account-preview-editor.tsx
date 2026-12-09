"use client";
import Modal from "@/components/ui/modal";
import type {
  AccountFundingSource,
  AccountKind,
  FinancialAccount,
} from "@/types/account-preview";
import { sourceFitsAccount } from "@/lib/expenses/account-preview";
import { useAccountPreviewForm } from "@/hooks/use-account-preview-form";

export default function AccountPreviewEditor({
  kind,
  account,
  sources,
  onSave,
  onClose,
  onRemove,
}: {
  kind: AccountKind;
  account?: FinancialAccount;
  sources: AccountFundingSource[];
  onSave: (account: FinancialAccount) => Promise<void>;
  onClose: () => void;
  onRemove?: () => Promise<void>;
}) {
  const form = useAccountPreviewForm(kind, account, sources, onSave, onRemove);
  const eligible = sources.filter((source) => sourceFitsAccount(source, kind));
  return (
    <Modal
      title={`${account ? "Edit" : "Add"} ${kind === "credit" ? "credit card" : "bank account"}`}
      onClose={form.pending ? () => {} : onClose}
    >
      <form onSubmit={form.submit}>
        <label className="field">
          Display name
          <input
            name="name"
            defaultValue={account?.name || ""}
            placeholder={
              kind === "credit"
                ? "e.g. HDFC Diners"
                : "e.g. HDFC everyday account"
            }
            required
            maxLength={80}
          />
        </label>
        <div className="form-row">
          <label className="field">
            Bank / issuer
            <input
              name="bank"
              defaultValue={account?.bank || ""}
              placeholder="e.g. HDFC"
              maxLength={80}
            />
          </label>
          <label className="field">
            Last four digits
            <input
              name="last4"
              defaultValue={account?.last4 || ""}
              placeholder="Optional"
              inputMode="numeric"
              maxLength={4}
              pattern="[0-9]{4}"
            />
          </label>
        </div>
        <fieldset className="af-link-sources">
          <legend>
            {kind === "credit"
              ? "Link this card's payment alerts"
              : "Link UPI, bank and debit-card alerts"}
          </legend>
          <p>Choose the payment sources that belong to this account.</p>
          {eligible.map((source) => (
            <label key={source.id} className="af-source-option">
              <input
                type="checkbox"
                name="bindings"
                value={source.id}
                defaultChecked={account?.bindings.includes(source.id)}
              />
              <span>
                <strong>{source.name}</strong>
                <small>
                  {source.channel} · {source.account}
                </small>
              </span>
            </label>
          ))}
          {!eligible.length && (
            <p>
              No matching alerts yet. You can add the account now and link it
              later.
            </p>
          )}
        </fieldset>
        <p className="source-note">
          When signed in, accounts and card links are saved to your workspace
          and load in other browsers. Adding a card does not connect a bank or
          change your imported payment records.
        </p>
        {form.error && (
          <p className="form-error" role="alert">
            {form.error}
          </p>
        )}
        <div className="modal-actions">
          {account && onRemove && (
            <button
              type="button"
              className="text-button"
              disabled={form.pending}
              onClick={form.remove}
            >
              {account.kind === "credit" || account.id.startsWith("added:")
                ? "Remove account profile"
                : "Reset account changes"}
            </button>
          )}
          <button
            type="button"
            className="button secondary"
            disabled={form.pending}
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="button primary" disabled={form.pending}>
            {form.pending
              ? "Saving…"
              : `Save ${kind === "credit" ? "card" : "account"}`}
          </button>
        </div>
      </form>
    </Modal>
  );
}
