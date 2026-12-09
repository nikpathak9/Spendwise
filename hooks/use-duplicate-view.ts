"use client";
import { useState } from "react";
import { usePagination } from "./use-pagination";
import type { DuplicateCandidate } from "@/types/duplicate-review";
import type { Transaction } from "@/lib/domain";

export function useDuplicateView(
  candidates: DuplicateCandidate[],
  kept: DuplicateCandidate[],
  merged: Transaction[],
) {
  const [view, setView] = useState<"possible" | "kept" | "merged">("possible");
  const rows =
    view === "possible" ? candidates : view === "kept" ? kept : merged;
  const { page, setPage } = usePagination<Transaction | DuplicateCandidate>(
    rows,
    5,
  );
  return {
    view,
    setView,
    page,
    setPage,
    total: rows.length,
    start: (page - 1) * 5,
    end: page * 5,
  };
}
