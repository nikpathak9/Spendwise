"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  readDemoSnapshot,
  writeDemoSnapshot,
} from "@/lib/expenses/demo-storage";
import { errorMessage } from "@/lib/errors";
import { isActiveTransaction } from "@/lib/expenses/visibility";
import { fetchWorkspace } from "@/services/workspace-repository";
import type {
  Notify,
  WorkspaceSnapshot,
  WorkspaceUser,
} from "@/types/workspace";

export function useWorkspaceData(
  user: WorkspaceUser | null,
  sessionReady: boolean,
  notify: Notify,
) {
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>({
    items: [],
    budgets: [],
    rules: [],
  });
  const [loadedOwner, setLoadedOwner] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const owner = user?.id || "demo";
  const ownerRef = useRef(owner);
  ownerRef.current = owner;
  useEffect(() => {
    if (!sessionReady) return;
    let cancelled = false;
    setLoading(true);
    // Defer work outside Supabase's synchronous auth callback.
    Promise.resolve()
      .then(async () =>
        user ? fetchWorkspace(user.id) : readDemoSnapshot(localStorage),
      )
      .then((data) => {
        if (!cancelled) {
          setSnapshot(data);
          setLoadedOwner(owner);
        }
      })
      .catch((error) => {
        if (!cancelled) notify(errorMessage(error));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, owner, sessionReady, notify]);
  useEffect(() => {
    if (!sessionReady || user || loadedOwner !== "demo") return;
    try {
      writeDemoSnapshot(localStorage, snapshot);
    } catch {
      notify(
        "Browser storage is unavailable. Demo changes will not survive a reload.",
      );
    }
  }, [snapshot, loadedOwner, sessionReady, user, notify]);
  const reload = useCallback(async () => {
    if (user) {
      const data = await fetchWorkspace(user.id);
      if (ownerRef.current === user.id) setSnapshot(data);
    }
  }, [user]);
  const ready = sessionReady && !loading && loadedOwner === owner;
  // Never show one account's records while another account is loading.
  const visible =
    loadedOwner === owner ? snapshot : { items: [], budgets: [], rules: [] };
  return {
    ...visible,
    allItems: visible.items,
    items: visible.items.filter(isActiveTransaction),
    excludedItems: visible.items.filter(
      (item) =>
        item.importReview?.status === "excluded" && !item.duplicateMerge,
    ),
    setSnapshot,
    reload,
    ready,
    loading,
  };
}
