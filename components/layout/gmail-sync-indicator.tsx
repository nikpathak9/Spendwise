"use client";
import { RefreshCw, AlertCircle, Pause } from "lucide-react";
import type { InboxSyncStatus } from "@/types/gmail-auto-sync";
export default function GmailSyncIndicator({
  enabled,
  online,
  statuses,
  onOpen,
}: {
  enabled: boolean;
  online: boolean;
  statuses: Record<string, InboxSyncStatus>;
  onOpen: () => void;
}) {
  const values = Object.values(statuses);
  const syncing = values.some((s) => s.phase === "syncing");
  const error = values.some((s) => s.phase === "error");
  const catchingUp = values.some((s) => s.phase === "catching-up");
  const text = !enabled
    ? "Sync paused"
    : !online
      ? "Sync offline"
      : syncing
        ? "Syncing payments"
        : error
          ? "Sync needs attention"
          : catchingUp
            ? "Catching up"
            : "Daily sync on";
  const Icon = !enabled ? Pause : error ? AlertCircle : RefreshCw;
  return (
    <button
      className={`gmail-sync-indicator ${error ? "has-error" : ""}`}
      onClick={onOpen}
      aria-label={`${text}. Open Connections`}
    >
      <Icon size={14} className={syncing ? "spin" : ""} />
      <span>{text}</span>
    </button>
  );
}
