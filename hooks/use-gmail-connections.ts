"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchGmailConnections,
  disconnectGmailConnection,
  syncGmailConnection,
  reprocessGmailConnection,
} from "@/services/gmail-client";
import { errorMessage } from "@/lib/errors";
import type {
  GmailConnection,
  GmailSyncMode,
  Notify,
  WorkspaceUser,
} from "@/types/workspace";
import type { RunAction } from "./use-async-action";
export function useGmailConnections(
  user: WorkspaceUser | null,
  notify: Notify,
  run: RunAction,
  reloadWorkspace: () => Promise<void>,
) {
  const [connections, setConnections] = useState<GmailConnection[]>([]);
  const owner = user?.id || null;
  const currentOwner = useRef(owner);
  currentOwner.current = owner;
  const [loadedOwner, setLoadedOwner] = useState<string | null>(null);
  const reload = useCallback(async () => {
    if (!owner) return;
    const data = await fetchGmailConnections();
    if (currentOwner.current === owner) {
      setConnections(data);
      setLoadedOwner(owner);
    }
  }, [owner]);
  useEffect(() => {
    let cancelled = false;
    setConnections([]);
    if (user)
      fetchGmailConnections()
        .then((data) => {
          if (!cancelled) {
            setConnections(data);
            setLoadedOwner(owner);
          }
        })
        .catch((error) => {
          if (!cancelled) notify(errorMessage(error));
        });
    return () => {
      cancelled = true;
    };
  }, [user, owner, notify]);
  async function sync(
    connection: GmailConnection,
    mode: GmailSyncMode = "latest",
  ) {
    return run(async () => {
      const result = await syncGmailConnection(connection.id, mode);
      await reloadWorkspace();
      await reload();
      notify(
        `${mode === "latest" ? "Latest email scan" : "Older email scan"}: imported ${result.imported} payments, ${result.autoCategorized} categorized automatically, ${result.needsReview} need review.${result.cardDetailsUpdated ? ` Updated card details on ${result.cardDetailsUpdated} existing payments.` : ""} ${result.hasMore ? "Older emails remain—select Import older emails to continue your history." : "Scan complete."}${mode === "latest" && !result.imported && !result.cardDetailsUpdated ? " If your payment alert has not arrived yet, sync again after it reaches Gmail." : ""}`,
      );
    });
  }
  async function disconnect(connection: GmailConnection) {
    return run(async () => {
      await disconnectGmailConnection(connection.id);
      await reload();
      notify("Gmail access revoked. Imported transactions are retained.");
    });
  }
  async function reprocess(connection: GmailConnection) {
    return run(async () => {
      let cursor: string | undefined;
      let processed = 0,
        categorized = 0,
        updated = 0,
        unavailable = 0,
        clearedReview = 0;
      try {
        while (true) {
          const result = await reprocessGmailConnection(connection.id, cursor);
          processed += result.processed;
          categorized += result.categorized;
          updated += result.updated;
          unavailable += result.unavailable;
          clearedReview += result.clearedReview;
          if (!result.hasMore) break;
          if (!result.cursor || result.cursor === cursor)
            throw new Error("Category repair stopped. Please try again.");
          cursor = result.cursor;
          notify(
            `Checked ${processed} imports; ${clearedReview} no longer need review. Still working…`,
          );
        }
      } finally {
        await reloadWorkspace();
      }
      notify(
        processed
          ? `Checked ${processed} imports: ${clearedReview} no longer need review, ${categorized} newly categorized, ${updated} updated. Uncertain payments stay in Review.${unavailable ? ` ${unavailable} emails were unavailable.` : ""}`
          : "No Gmail imports awaiting review.",
      );
    });
  }
  return {
    connections: loadedOwner === owner ? connections : [],
    sync,
    disconnect,
    reprocess,
  };
}
