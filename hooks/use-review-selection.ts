"use client";
import { useState } from "react";
import type { Transaction } from "@/lib/domain";
import { bulkReviewLimit } from "@/lib/expenses/bulk-review";

export function useReviewSelection(items: Transaction[], scope: string) {
  const [state, setState] = useState<{
    scope: string;
    ids: string[];
    error: string;
  }>({ scope, ids: [], error: "" });
  const ids =
    state.scope === scope
      ? state.ids.filter((id) => items.some((item) => item.id === id))
      : [];
  function toggle(chosen: string[]) {
    setState((previous) => {
      const active =
        previous.scope === scope
          ? previous.ids.filter((id) => items.some((item) => item.id === id))
          : [];
      const all = chosen.every((id) => active.includes(id));
      const next = all
        ? active.filter((id) => !chosen.includes(id))
        : [...new Set([...active, ...chosen])];
      if (next.length > bulkReviewLimit)
        return {
          scope,
          ids: active,
          error: `Select up to ${bulkReviewLimit} payments at a time. Expand a group to choose individual payments.`,
        };
      return { scope, ids: next, error: "" };
    });
  }
  return {
    ids,
    selected: items.filter((item) => ids.includes(item.id)),
    toggle,
    clear: () => setState({ scope, ids: [], error: "" }),
    error: state.scope === scope ? state.error : "",
  };
}
