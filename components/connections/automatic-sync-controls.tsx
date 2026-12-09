"use client";
import { RefreshCw } from "lucide-react";
export default function AutomaticSyncControls({
  enabled,
  online,
  visible,
  onChange,
}: {
  enabled: boolean;
  online: boolean;
  visible: boolean;
  onChange: (enabled: boolean) => void;
}) {
  return (
    <section
      className="automatic-sync-controls"
      aria-label="Automatic Gmail syncing"
    >
      <div>
        <strong>
          <RefreshCw size={16} />
          Daily automatic sync {enabled ? "on" : "paused"}
        </strong>
        <p>
          {!enabled
            ? "Use Sync latest payments, or turn automatic syncing back on."
            : !online
              ? "You're offline. Checks resume when your connection returns."
              : !visible
                ? "Checks resume when you return to Spendwise."
                : "One automatic check per day (India time) when Spendwise is open. Sync manually anytime. An unfinished daily scan continues in batches."}
        </p>
      </div>
      <button
        className="button secondary"
        aria-pressed={enabled}
        onClick={() => onChange(!enabled)}
      >
        {enabled ? "Pause auto-sync" : "Enable auto-sync"}
      </button>
    </section>
  );
}
