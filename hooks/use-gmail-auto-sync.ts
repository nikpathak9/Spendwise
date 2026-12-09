"use client";
import { useEffect, useRef, useState } from "react";
import { autoSyncGmailConnection } from "@/services/gmail-client";
import { AutoSyncScheduler } from "@/lib/gmail/auto-sync-scheduler";
import type { GmailConnection } from "@/types/workspace";
import type { InboxSyncStatus } from "@/types/gmail-auto-sync";

export function useGmailAutoSync(
  owner: string | null,
  connections: GmailConnection[],
  paused: boolean,
  reloadWorkspace: () => Promise<void>,
) {
  const [preference, setPreference] = useState<{
    owner: string | null;
    enabled: boolean;
  }>({ owner: null, enabled: true });
  const [status, setStatus] = useState<{
    owner: string | null;
    inboxes: Record<string, InboxSyncStatus>;
  }>({ owner: null, inboxes: {} });
  const [environment, setEnvironment] = useState({
    visible: true,
    online: true,
  });
  const current = useRef({
    connections,
    paused,
    reloadWorkspace,
    enabled: false,
  });
  const enabled = preference.owner === owner && preference.enabled;
  const wake = useRef<(() => void) | null>(null);
  current.current = { connections, paused, reloadWorkspace, enabled };
  useEffect(() => {
    const key = `spendwise-auto-sync-v1:${owner}`;
    const read = () => {
      let enabled = true;
      try {
        enabled = localStorage.getItem(key) !== "paused";
      } catch {
        /* In-memory controls remain available. */
      }
      setPreference({ owner, enabled });
    };
    read();
    const onStorage = (event: StorageEvent) => {
      if (event.key === key) read();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [owner]);
  useEffect(() => {
    if (!owner) return;
    const canRun = () =>
      current.current.enabled &&
      !current.current.paused &&
      document.visibilityState === "visible" &&
      navigator.onLine;
    const runner = new AutoSyncScheduler({
      now: Date.now,
      canRun,
      sync: autoSyncGmailConnection,
      checkpoint: (id) => {
        const connection = current.current.connections.find((c) => c.id === id);
        return connection
          ? {
              attemptedAt: connection.auto_sync_attempted_at,
              lastChecked: connection.last_auto_sync,
              pending: connection.autoSyncPending,
              retryAfter: connection.auto_sync_retry_after,
            }
          : undefined;
      },
      changed: () => current.current.reloadWorkspace(),
      status: (id, next) =>
        setStatus((previous) => ({
          owner,
          inboxes: {
            ...(previous.owner === owner ? previous.inboxes : {}),
            [id]: next,
          },
        })),
    });
    const tick = () => {
      const visible = document.visibilityState === "visible",
        online = navigator.onLine;
      setEnvironment((previous) =>
        previous.visible === visible && previous.online === online
          ? previous
          : { visible, online },
      );
      void runner.tick(current.current.connections.map((c) => c.id));
    };
    tick();
    wake.current = tick;
    // This timer only checks local clocks; it performs no network/database polling.
    const timer = window.setInterval(tick, 15000);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("online", tick);
    window.addEventListener("offline", tick);
    return () => {
      runner.dispose();
      wake.current = null;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("online", tick);
      window.removeEventListener("offline", tick);
    };
  }, [owner]);
  useEffect(() => {
    wake.current?.();
  }, [connections, enabled, paused]);
  function setEnabled(value: boolean) {
    setPreference({ owner, enabled: value });
    try {
      localStorage.setItem(
        `spendwise-auto-sync-v1:${owner}`,
        value ? "enabled" : "paused",
      );
    } catch {
      /* Keep the user's choice for this session. */
    }
  }
  return {
    enabled,
    setEnabled,
    statuses:
      status.owner === owner
        ? Object.fromEntries(
            connections.flatMap((connection) =>
              status.inboxes[connection.id]
                ? [[connection.id, status.inboxes[connection.id]]]
                : [],
            ),
          )
        : {},
    online: environment.online,
    visible: environment.visible,
  };
}
