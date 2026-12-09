"use client";
import { useState, type FormEvent } from "react";
import { suggestCategory, type Transaction, type Rule } from "@/lib/domain";
import { errorMessage } from "@/lib/errors";
import { transactionFromForm } from "@/lib/expenses/transaction-form";

export function useTransactionForm(
  value: Partial<Transaction>,
  rules: Rule[],
  onSave: (transaction: Transaction, remember: boolean) => void,
) {
  const [category, setCategory] = useState(value.category || "Uncategorized");
  const [error, setError] = useState("");
  const [method, setMethod] = useState<Transaction["method"]>(
    value.method || "UPI",
  );
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      onSave(
        transactionFromForm(data, value, category),
        data.get("remember") === "on",
      );
    } catch (error) {
      setError(errorMessage(error));
    }
  }
  function suggest(merchant: string) {
    if (category === "Uncategorized")
      setCategory(suggestCategory(merchant, rules));
  }
  return { category, setCategory, method, setMethod, error, submit, suggest };
}
