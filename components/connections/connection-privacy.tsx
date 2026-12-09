"use client";
import { ChevronDown, Download, ShieldCheck } from "lucide-react";

export default function ConnectionPrivacy({
  signedIn,
  busy,
  onReset,
  onExport,
}: {
  signedIn: boolean;
  busy: boolean;
  onReset: () => void;
  onExport: () => void;
}) {
  return (
    <details className="panel connection-privacy">
      <summary>
        <span>
          <ShieldCheck size={18} />
          Privacy & data
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div className="connection-privacy-content">
        <p>
          Connecting Gmail grants read access to your mailbox. Spendwise filters
          for payment alerts, but Google's permission cannot be limited to
          financial emails. It does not send or change emails.
        </p>
        <p>
          {signedIn
            ? "Disconnecting an inbox stops access and keeps your imported expenses. Export the selected month's transactions any time."
            : "Demo changes are saved in this browser. Resetting restores the sample dataset."}
        </p>
        <button
          className="button secondary"
          disabled={busy}
          onClick={signedIn ? onExport : onReset}
        >
          {signedIn && <Download size={15} />}
          {signedIn ? "Export selected month" : "Reset demo data"}
        </button>
      </div>
    </details>
  );
}
