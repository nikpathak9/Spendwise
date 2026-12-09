"use client";
import { Plus, Mail } from "lucide-react";
import type {
  WorkspaceUser,
  GmailConnection as Connection,
  GmailSyncMode,
} from "@/types/workspace";
import GmailAccountCard from "./gmail-account-card";
import ConnectionReport from "./connection-report";
import ConnectionPrivacy from "./connection-privacy";
import AutomaticSyncControls from "./automatic-sync-controls";
import type { useGmailAutoSync } from "@/hooks/use-gmail-auto-sync";
import ExcludedImports from "./excluded-imports";
import type { Transaction } from "@/lib/domain";
export default function ConnectionsView({
  user,
  connections,
  autoSync,
  busy,
  sync,
  disconnect,
  reprocess,
  audit,
  readCards,
  cardReport,
  importMonth,
  selectedMonth,
  monthReport,
  excludedItems,
  onRestore,
  auditReport,
  onConnect,
  onReset,
  onExport,
}: {
  user: WorkspaceUser | null;
  connections: Connection[];
  autoSync: ReturnType<typeof useGmailAutoSync>;
  busy: boolean;
  sync: (connection: Connection, mode?: GmailSyncMode) => void;
  disconnect: (connection: Connection) => void;
  reprocess: (connection: Connection) => void;
  audit: (connection: Connection) => void;
  readCards: (connection: Connection) => void;
  cardReport?: string;
  importMonth: (connection: Connection, month: string) => void;
  selectedMonth: string;
  monthReport: { connectionId: string; text: string } | null;
  excludedItems: Transaction[];
  onRestore: (transaction: Transaction) => void;
  auditReport?: string;
  onConnect: () => void;
  onReset: () => void;
  onExport: () => void;
}) {
  return (
    <div className="connections-page">
      <section className="inbox-section" aria-label="Connected Gmail inboxes">
        <div className="inbox-section-heading">
          <div>
            <h2>
              Gmail inboxes <span>{connections.length}</span>
            </h2>
            <p>Sync after your bank's payment alert reaches Gmail.</p>
          </div>
          <button
            className="button secondary"
            disabled={busy}
            onClick={onConnect}
          >
            <Plus size={16} />
            {connections.length ? "Add inbox" : "Connect Gmail"}
          </button>
        </div>
        {connections.length > 0 && (
          <AutomaticSyncControls
            enabled={autoSync.enabled}
            online={autoSync.online}
            visible={autoSync.visible}
            onChange={autoSync.setEnabled}
          />
        )}
        <div className="inbox-list">
          {connections.map((c) => (
            <GmailAccountCard
              key={c.id}
              connection={c}
              syncStatus={autoSync.statuses[c.id]}
              autoSyncEnabled={autoSync.enabled}
              busy={busy}
              sync={sync}
              disconnect={disconnect}
              reprocess={reprocess}
              audit={audit}
              readCards={readCards}
              importMonth={importMonth}
              selectedMonth={selectedMonth}
              monthReport={
                monthReport?.connectionId === c.id
                  ? monthReport.text
                  : undefined
              }
            />
          ))}
          {!connections.length && (
            <div className="panel inbox-empty">
              <div className="inbox-empty-icon">
                <Mail size={37} />
              </div>
              <h3>Bring your payment alerts together</h3>
              <p>
                Connect each Gmail inbox to import supported payment alerts into
                your accounts and cards.
              </p>
            </div>
          )}
        </div>
      </section>
      <ConnectionReport
        label="Payment check result"
        message={auditReport}
        busy={busy}
      />
      <ConnectionReport
        label="Card details result"
        message={cardReport}
        busy={busy}
      />
      <ExcludedImports
        items={excludedItems}
        busy={busy}
        onRestore={onRestore}
      />
      <ConnectionPrivacy
        signedIn={!!user}
        busy={busy}
        onReset={onReset}
        onExport={onExport}
      />
    </div>
  );
}
