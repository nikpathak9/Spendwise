export type GmailAutoCursor = {
  historyId?: string;
  historyPage?: string;
  recovery?: { after: number; before: number; baseline: string; page?: string };
  pending?: { ids: string[]; nextPage?: string; completedHistoryId: string };
};
export type GmailAutoSyncResult = {
  checked: number;
  imported: number;
  cardDetailsUpdated: number;
  hasMore: boolean;
  lastChecked: string | null;
  deferred?: boolean;
  nextCheckAt?: string;
};
export type InboxSyncStatus = {
  phase: "waiting" | "syncing" | "current" | "catching-up" | "error";
  lastChecked?: string | null;
  error?: string;
  retryAt?: number;
  checked?: number;
};
