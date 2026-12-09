"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  loadAndMigrateAccountRegistry,
  saveAccountRegistry,
} from "@/services/account-registry";
import {
  readAccountPreview,
  writeAccountPreview,
} from "@/services/account-preview-storage";
import { errorMessage } from "@/lib/errors";
import type { AccountRegistry } from "@/lib/expenses/account-registry";
import type { FinancialAccount } from "@/types/account-preview";

const empty: AccountRegistry = { accounts: [], version: 0, initialized: false };
export function useAccountRegistry(owner: string) {
  const [state, setState] = useState<{
    owner: string;
    registry: AccountRegistry;
  } | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [attempt, retry] = useState(0);
  const activeOwner = useRef(owner);
  useEffect(() => {
    activeOwner.current = owner;
  }, [owner]);
  const cache = useCallback(
    (registry: AccountRegistry) => {
      try {
        const local = readAccountPreview(localStorage, owner);
        if (
          JSON.stringify(local.accounts) === JSON.stringify(registry.accounts)
        )
          return;
        writeAccountPreview(localStorage, owner, {
          ...local,
          accounts: registry.accounts,
        });
      } catch {
        /* Cloud persistence does not depend on browser storage. */
      }
    },
    [owner],
  );
  useEffect(() => {
    let cancelled = false;
    setError("");
    const load = async () => {
      let local = { accounts: [] as FinancialAccount[] };
      try {
        local = readAccountPreview(localStorage, owner);
      } catch {
        /* A fresh browser can load directly from the cloud. */
      }
      const registry =
        owner === "demo"
          ? { accounts: local.accounts, version: 0, initialized: true }
          : await loadAndMigrateAccountRegistry(owner, local.accounts);
      if (!cancelled) {
        setState({ owner, registry });
        if (registry.initialized) cache(registry);
      }
    };
    void load().catch((cause) => {
      if (!cancelled) setError(errorMessage(cause));
    });
    return () => {
      cancelled = true;
    };
  }, [owner, attempt, cache]);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible" && !saving)
        retry((value) => value + 1);
    };
    const storage = (event: StorageEvent) => {
      if (event.key === `spendwise-account-preview-v1:${owner}`) refresh();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("storage", storage);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("storage", storage);
    };
  }, [owner, saving]);
  async function save(accounts: FinancialAccount[], before: AccountRegistry) {
    if (state?.owner !== owner)
      throw new Error("Wait for your card setup to load.");
    setSaving(true);
    try {
      const registry =
        owner === "demo"
          ? { accounts, version: before.version + 1, initialized: true }
          : await saveAccountRegistry(owner, before, accounts);
      if (activeOwner.current !== owner) return;
      setState({ owner, registry });
      cache(registry);
    } finally {
      if (activeOwner.current === owner) setSaving(false);
    }
  }
  return {
    snapshot: state?.owner === owner ? state.registry : empty,
    ready: state?.owner === owner,
    error,
    saving,
    save,
    reload: () => retry((value) => value + 1),
  };
}
