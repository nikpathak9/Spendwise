"use client";
import type { GmailConnection } from "@/types/workspace";

export default function InboxMaintenance({
  connection,
  busy,
  readCards,
  reprocess,
  audit,
  disconnect,
}: {
  connection: GmailConnection;
  busy: boolean;
  readCards: (connection: GmailConnection) => void;
  reprocess: (connection: GmailConnection) => void;
  audit: (connection: GmailConnection) => void;
  disconnect: (connection: GmailConnection) => void;
}) {
  return (
    <div className="inbox-maintenance">
      <div>
        <p>Refresh card identities from imported alerts.</p>
        <button
          className="button secondary"
          disabled={busy}
          onClick={() => readCards(connection)}
        >
          Read card details
        </button>
      </div>
      <div>
        <p>Apply merchant rules to payments waiting for review.</p>
        <button
          className="button secondary"
          disabled={busy}
          onClick={() => reprocess(connection)}
        >
          Re-categorize imports
        </button>
      </div>
      <div>
        <p>Check imported alerts for promotions and reminders.</p>
        <button
          className="button secondary"
          disabled={busy}
          onClick={() => audit(connection)}
        >
          Check for non-payments
        </button>
      </div>
      <div className="inbox-disconnect">
        <p>Stop Gmail access. Imported expenses stay saved.</p>
        <button
          className="button secondary"
          disabled={busy}
          onClick={() => disconnect(connection)}
        >
          Disconnect inbox
        </button>
      </div>
    </div>
  );
}
