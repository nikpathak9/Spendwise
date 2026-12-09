"use client";
import { ArrowRight, Inbox } from "lucide-react";
import type { Transaction } from "@/lib/domain";
import type { AccountKind, FinancialAccount } from "@/types/account-preview";
import type { PaymentSourceRule } from "@/types/payment-source";
import type { useAccountPreview } from "@/hooks/use-account-preview";
import AccountCollection from "./account-collection";
import AccountDetailView from "./account-detail-view";
import AccountPreviewEditor from "./account-preview-editor";
import CurrencySummary from "@/components/transactions/currency-summary";

export default function AccountFirstView({
  preview,
  view,
  month,
  sourceRules,
  onOpen,
  onEdit,
  onAdd,
}: {
  preview: ReturnType<typeof useAccountPreview>;
  view: AccountKind;
  month: string;
  sourceRules: PaymentSourceRule[];
  onOpen: (account: FinancialAccount) => void;
  onEdit: (transaction: Transaction) => void;
  onAdd: () => void;
}) {
  const unassigned = preview.unassigned.filter((item) =>
    item.date.startsWith(month),
  );
  if (!preview.ready)
    return (
      <section className="panel spending-empty" role="status">
        <p>{preview.error || "Loading your saved accounts and cards…"}</p>
        {preview.error && (
          <button className="button secondary" onClick={preview.reload}>
            Retry loading accounts
          </button>
        )}
      </section>
    );
  return (
    <>
      {preview.error && (
        <p role="status" className="form-error">
          {preview.error}{" "}
          <button className="text-button" onClick={preview.reload}>
            Retry loading accounts
          </button>
        </p>
      )}
      {preview.selectedId ? (
        <AccountDetailView
          key={`detail:${preview.selectedId}`}
          account={preview.selected}
          items={preview.detailItems}
          month={month}
          sourceRules={sourceRules}
          onBack={() => preview.selectAccount(null)}
          onEditAccount={(account) =>
            preview.setEditor({ kind: account.kind, account })
          }
          onEdit={onEdit}
          onAdd={onAdd}
        />
      ) : (
        <>
          <CurrencySummary
            items={
              view === "credit" ? preview.creditMonthly : preview.bankMonthly
            }
          />
          <AccountCollection
            kind={view}
            accounts={preview.summaries.filter(
              (account) => account.kind === view,
            )}
            onOpen={onOpen}
            onEdit={(account) =>
              preview.setEditor({ kind: account.kind, account })
            }
            onAdd={(kind) => preview.setEditor({ kind })}
          />
          {unassigned.length > 0 && (
            <button
              className="af-unassigned"
              onClick={() => preview.selectAccount("unassigned")}
            >
              <Inbox size={21} />
              <span>
                <strong>
                  {unassigned.length}{" "}
                  {unassigned.length === 1 ? "record" : "records"} in unassigned
                  & cash
                </strong>
                <small>
                  Review unidentified accounts or link a debit card to its bank
                  account.
                </small>
              </span>
              <ArrowRight size={18} />
            </button>
          )}
        </>
      )}
      {preview.editor && (
        <AccountPreviewEditor
          key={`editor:${preview.editor.account?.id || preview.editor.kind}`}
          kind={preview.editor.kind}
          account={preview.editor.account}
          sources={preview.sources}
          onSave={preview.save}
          onRemove={
            preview.editor.account
              ? () => preview.remove(preview.editor!.account!)
              : undefined
          }
          onClose={() => preview.setEditor(null)}
        />
      )}
    </>
  );
}
