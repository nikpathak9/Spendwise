"use client";
import { useEffect, useState } from "react";
import type { Transaction } from "@/lib/domain";
import type { PaymentReceipt } from "@/types/payment-receipt";
import { fetchPaymentReceipt } from "@/services/gmail-client";
import { errorMessage } from "@/lib/errors";

export function usePaymentReceipt(value: Partial<Transaction>) {
  const [receipt, setReceipt] = useState<PaymentReceipt | undefined>(
    value.receipt,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setReceipt(value.receipt);
    setError("");
    setLoading(false);
    if (
      value.source !== "Gmail" ||
      !value.id ||
      (value.receipt?.assessment && value.receipt.cardIdentity?.version === 1)
    )
      return;
    setLoading(true);
    fetchPaymentReceipt(value.id, controller.signal)
      .then((details) => {
        if (!controller.signal.aborted) setReceipt(details);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(errorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [value.id, value.source, value.receipt, attempt]);
  return {
    receipt,
    loading,
    error,
    retry: () => setAttempt((previous) => previous + 1),
  };
}
