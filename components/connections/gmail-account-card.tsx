"use client";
import { Check, ChevronDown, RefreshCw } from "lucide-react";
import GoogleMark from "@/components/ui/google-mark";
import type {
  GmailConnection as Connection,
  GmailSyncMode,
} from "@/types/workspace";
import MonthImportPanel from "./month-import-panel";
import InboxMaintenance from "./inbox-maintenance";
import ConnectionReport from "./connection-report";
import InboxSyncStatus from "./inbox-sync-status";
import type { InboxSyncStatus as SyncStatus } from "@/types/gmail-auto-sync";
export default function GmailAccountCard({
  connection: c,
  busy,
  sync,
  disconnect,
  reprocess,
  audit,
  readCards,
  importMonth,
  selectedMonth,
  monthReport,
  syncStatus,
  autoSyncEnabled,
}: {
  connection: Connection;
  busy: boolean;
  sync: (connection: Connection, mode?: GmailSyncMode) => void;
  disconnect: (connection: Connection) => void;
  reprocess: (connection: Connection) => void;
  audit: (connection: Connection) => void;
  readCards: (connection: Connection) => void;
  importMonth: (connection: Connection, month: string) => void;
  selectedMonth: string;
  monthReport?: string;
  syncStatus?: SyncStatus;
  autoSyncEnabled: boolean;
}) {
  return (
    <article className="panel inbox-card" aria-label={c.email}>
      <div className="inbox-card-header">
        <div className="inbox-identity">
          <span className="inbox-provider">
            <GoogleMark />
          </span>
          <div>
            <strong>{c.email}</strong>
            <InboxSyncStatus
              connection={c}
              status={syncStatus}
              enabled={autoSyncEnabled}
            />
          </div>
        </div>
        <span className="inbox-status">
          <Check size={13} />
          Connected
        </span>
        <button
          className="button primary"
          disabled={busy}
          onClick={() => sync(c, "latest")}
        >
          <RefreshCw size={16} />
          Sync latest payments
        </button>
      </div>
      <details className="inbox-disclosure">
        <summary>
          Import history
          <ChevronDown size={16} aria-hidden="true" />
        </summary>
        <div className="inbox-disclosure-content">
          <MonthImportPanel
            connection={c}
            initialMonth={selectedMonth}
            busy={busy}
            onImport={importMonth}
          />
          {c.hasMore && (
            <div className="inbox-older-scan">
              <p>Continue your saved scan of the past 90 days.</p>
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => sync(c, "history")}
              >
                Import older emails
              </button>
            </div>
          )}
        </div>
      </details>
      <details className="inbox-disclosure">
        <summary>
          Manage inbox
          <ChevronDown size={16} aria-hidden="true" />
        </summary>
        <InboxMaintenance
          connection={c}
          busy={busy}
          readCards={readCards}
          reprocess={reprocess}
          audit={audit}
          disconnect={disconnect}
        />
      </details>
      <ConnectionReport
        label="Monthly import result"
        message={monthReport}
        busy={busy}
      />
    </article>
  );
}
