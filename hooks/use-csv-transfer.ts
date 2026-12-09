"use client";
import { useRef } from "react";
import { parseCsv, exportCsv } from "@/lib/csv";
import { errorMessage } from "@/lib/errors";
import type { Transaction } from "@/lib/domain";
import type { Notify } from "@/types/workspace";
import type { PaymentSourceRule } from "@/types/payment-source";
export function useCsvTransfer(
  notify: Notify,
  onPreview: (transactions: Transaction[]) => void,
) {
  const file = useRef<HTMLInputElement>(null);
  async function importFile(selected: File) {
    try {
      if (selected.size > 2_000_000)
        throw new Error("Choose a CSV smaller than 2 MB.");
      const transactions = parseCsv(await selected.text());
      if (!transactions.length) throw new Error("No transactions found.");
      onPreview(transactions);
    } catch (error) {
      notify(errorMessage(error));
    }
  }
  function download(
    transactions: Transaction[],
    month: string,
    sourceRules: PaymentSourceRule[] = [],
  ) {
    const url = URL.createObjectURL(
      new Blob([exportCsv(transactions, sourceRules)], {
        type: "text/csv;charset=utf-8;",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `spendwise-${month}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${transactions.length} transactions.`);
  }
  return {
    file,
    importFile,
    download,
    openFilePicker: () => file.current?.click(),
  };
}
