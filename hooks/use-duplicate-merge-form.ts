"use client";
import { useState } from "react";
import type { Transaction } from "@/lib/domain";
import { preferredMergeCategory } from "@/lib/expenses/duplicates";

export function useDuplicateMergeForm(first: Transaction, second: Transaction) {
  const [category, setCategory] = useState(() =>
    preferredMergeCategory(first, second),
  );
  return {
    category,
    setCategory,
    categories: [...new Set([first.category, second.category])],
  };
}
