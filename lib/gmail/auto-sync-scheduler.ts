import type {
  GmailAutoSyncResult,
  InboxSyncStatus,
} from "../../types/gmail-auto-sync";
import {
  checkpointDue,
  nextDailySync,
  type DailySyncCheckpoint,
} from "./daily-sync";

// One request at a time; each inbox keeps its own retry clock so an unavailable
// mailbox cannot block another inbox. Server leases coordinate other tabs/devices.
export class AutoSyncScheduler {
  private active = false;
  private disposed = false;
  private records = new Map<string, { due: number; status: InboxSyncStatus }>();
  private refreshNeeded = false;
  private refreshDue = 0;
  constructor(
    private readonly options: {
      now: () => number;
      canRun: () => boolean;
      sync: (id: string) => Promise<GmailAutoSyncResult>;
      changed: () => Promise<void>;
      status: (id: string, status: InboxSyncStatus) => void;
      checkpoint?: (id: string) => DailySyncCheckpoint | undefined;
    },
  ) {}
  dispose() {
    this.disposed = true;
  }
  async tick(ids: string[]) {
    if (this.active || this.disposed || !this.options.canRun()) return;
    for (const key of this.records.keys())
      if (!ids.includes(key)) this.records.delete(key);
    for (const id of ids) {
      if (this.records.has(id)) continue;
      const checkpoint = this.options.checkpoint?.(id);
      const due = checkpointDue(checkpoint, this.options.now());
      const blocked =
        checkpoint?.retryAfter &&
        Date.parse(checkpoint.retryAfter) > this.options.now();
      const status: InboxSyncStatus = {
        phase: blocked
          ? "error"
          : checkpoint?.pending
            ? "catching-up"
            : "current",
        lastChecked: checkpoint?.lastChecked,
        ...(blocked
          ? {
              error:
                "Today's automatic check could not finish. Sync manually or wait until tomorrow.",
            }
          : {}),
      };
      this.records.set(id, { due, status });
      if (due > this.options.now()) this.options.status(id, status);
    }
    const id = ids.find(
      (key) => (this.records.get(key)?.due || 0) <= this.options.now(),
    );
    if (!id && (!this.refreshNeeded || this.refreshDue > this.options.now()))
      return;
    this.active = true;
    try {
      if (id) {
        const previous = this.records.get(id);
        this.options.status(id, { ...previous?.status, phase: "syncing" });
        try {
          const result = await this.options.sync(id);
          if (this.disposed) return;
          this.refreshNeeded ||=
            result.imported > 0 || result.cardDetailsUpdated > 0;
          const status: InboxSyncStatus = {
            phase: result.hasMore
              ? "catching-up"
              : result.deferred
                ? "waiting"
                : "current",
            lastChecked: result.lastChecked || previous?.status.lastChecked,
            checked: (previous?.status.checked || 0) + result.checked,
          };
          this.records.set(id, {
            due: result.nextCheckAt
              ? Date.parse(result.nextCheckAt)
              : result.hasMore
                ? this.options.now() + 15000
                : result.deferred && !result.lastChecked
                  ? this.options.now() + 60000
                  : nextDailySync(this.options.now()),
            status,
          });
          this.options.status(id, status);
        } catch (error) {
          if (this.disposed) return;
          const retryAt = nextDailySync(this.options.now());
          const status: InboxSyncStatus = {
            phase: "error",
            lastChecked: previous?.status.lastChecked,
            error:
              error instanceof Error
                ? error.message
                : "Sync could not finish. Retrying automatically.",
            retryAt,
          };
          this.records.set(id, { due: retryAt, status });
          this.options.status(id, status);
          // A stopped batch can already have saved payments. Refresh without
          // advancing its cursor; the next attempt safely replays those IDs.
          this.refreshNeeded = true;
        }
      }
      if (
        this.refreshNeeded &&
        this.refreshDue <= this.options.now() &&
        !this.disposed &&
        this.options.canRun()
      ) {
        try {
          await this.options.changed();
          this.refreshNeeded = false;
        } catch {
          this.refreshDue = nextDailySync(this.options.now());
          if (id) {
            const record = this.records.get(id);
            const status: InboxSyncStatus = {
              ...record?.status,
              phase: "error",
              error:
                "Payments are saved, but the dashboard could not refresh. Please reload the page.",
            };
            if (record) record.status = status;
            this.options.status(id, status);
          }
        }
      }
    } finally {
      this.active = false;
    }
  }
}
