"use client";
import { useState, type FormEvent } from "react";
import { accountFromForm } from "@/lib/expenses/account-preview";
import { errorMessage } from "@/lib/errors";
import type {
  AccountFundingSource,
  AccountKind,
  FinancialAccount,
} from "@/types/account-preview";

export function useAccountPreviewForm(
  kind: AccountKind,
  existing: FinancialAccount | undefined,
  sources: AccountFundingSource[],
  onSave: (account: FinancialAccount) => Promise<void>,
  onRemove?: () => Promise<void>,
) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await onSave(
        accountFromForm(
          new FormData(event.currentTarget),
          existing,
          kind,
          sources,
        ),
      );
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setPending(false);
    }
  }
  async function remove() {
    if (!onRemove) return;
    setPending(true);
    setError("");
    try {
      await onRemove();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setPending(false);
    }
  }
  return { error, pending, submit, remove };
}
