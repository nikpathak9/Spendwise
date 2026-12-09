"use client";
import { useState } from "react";
import {
  auditGmailImports,
  restoreExcludedImport,
  excludeSelectedImport,
} from "@/services/import-review";
import type { Transaction } from "@/lib/domain";
import type { PaymentReceipt } from "@/types/payment-receipt";
import type { GmailConnection, Notify, WorkspaceUser } from "@/types/workspace";
import type { RunAction } from "./use-async-action";

export function useImportReview(
  user: WorkspaceUser | null,
  notify: Notify,
  run: RunAction,
  reloadWorkspace: () => Promise<void>,
) {
  const [report, setReport] = useState<{
    owner: string;
    message: string;
  } | null>(null);
  async function audit(connection: GmailConnection) {
    if (!user) return;
    return run(async () => {
      let after: string | undefined;
      let checked = 0,
        excluded = 0,
        unavailable = 0;
      try {
        while (true) {
          const result = await auditGmailImports(connection.id, after);
          checked += result.checked;
          excluded += result.excluded;
          unavailable += result.unavailable;
          if (!result.hasMore) break;
          if (!result.cursor || result.cursor === after)
            throw new Error("Import check stopped. It is safe to retry.");
          after = result.cursor;
          setReport({
            owner: user.id,
            message: `Checked ${checked} emails; excluded ${excluded}. Still checking…`,
          });
        }
      } finally {
        await reloadWorkspace();
      }
      const message = `Checked ${checked} imported alerts; moved ${excluded} to Excluded emails.${unavailable ? ` ${unavailable} source emails were unavailable and left unchanged.` : ""} Payments you confirmed were left unchanged.`;
      setReport({ owner: user.id, message });
      notify(message);
    });
  }
  async function restore(transaction: Transaction) {
    if (!user) return;
    return run(async () => {
      await restoreExcludedImport(user.id, transaction);
      await reloadWorkspace();
      notify(
        "Restored to review. Future automatic checks will keep this payment.",
      );
    });
  }
  async function exclude(transaction: Transaction, receipt?: PaymentReceipt) {
    if (!user) return;
    return run(async () => {
      await excludeSelectedImport(user.id, transaction, receipt);
      await reloadWorkspace();
      notify(
        "Excluded from spending. You can restore it under Connections → Excluded emails.",
      );
    });
  }
  return {
    audit,
    restore,
    exclude,
    report: report?.owner === user?.id ? report?.message : undefined,
  };
}
