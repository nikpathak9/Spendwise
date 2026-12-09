import type { GmailConnection } from "@/types/workspace";
import type { InboxSyncStatus as Status } from "@/types/gmail-auto-sync";
export default function InboxSyncStatus({
  connection,
  status,
  enabled,
}: {
  connection: GmailConnection;
  status?: Status;
  enabled: boolean;
}) {
  const lastChecked = status?.lastChecked || connection.last_auto_sync;
  const date = lastChecked || connection.last_sync;
  const formatted = date
    ? new Date(date).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      })
    : null;
  return (
    <div className="inbox-sync-status" role="status">
      <small>
        {enabled && status?.phase === "syncing"
          ? "Checking for new payments…"
          : enabled && status?.phase === "catching-up"
            ? `Catching up on recent emails… ${status.checked || 0} checked.`
            : formatted
              ? `Last ${lastChecked ? "automatic check" : "manual scan"} ${formatted} IST`
              : enabled
                ? "Waiting for the first automatic check"
                : "Connected · not yet scanned"}
      </small>
      {status?.phase === "error" && (
        <p className="inbox-sync-error">
          {status.error}{" "}
          {enabled
            ? "Next automatic attempt is tomorrow. You can sync manually anytime."
            : "Automatic retries are paused."}
        </p>
      )}
    </div>
  );
}
