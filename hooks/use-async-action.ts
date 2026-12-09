"use client";
import { useCallback, useState } from "react";
import { errorMessage } from "@/lib/errors";
import type { Notify } from "@/types/workspace";
type ActionResult<T> = { ok: true; value: T } | { ok: false };
export function useAsyncAction(notify: Notify) {
  const [pending, setPending] = useState(0);
  const run = useCallback(
    async <T>(action: () => Promise<T>): Promise<ActionResult<T>> => {
      setPending((count) => count + 1);
      try {
        return { ok: true, value: await action() };
      } catch (error) {
        notify(errorMessage(error));
        return { ok: false };
      } finally {
        setPending((count) => count - 1);
      }
    },
    [notify],
  );
  return { busy: pending > 0, run };
}
export type RunAction = ReturnType<typeof useAsyncAction>["run"];
