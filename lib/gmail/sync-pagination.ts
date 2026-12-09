import type { GmailSyncMode } from "../../types/workspace";

export function gmailSyncMode(value: unknown): GmailSyncMode {
  if (value === undefined) return "latest";
  if (value === "latest" || value === "history") return value;
  throw new Error("Choose latest payments or older emails.");
}

export function gmailSyncPageToken(
  mode: GmailSyncMode,
  savedToken: string | null,
): string | undefined {
  return mode === "history" ? savedToken || undefined : undefined;
}

export function gmailSyncProgress(
  mode: GmailSyncMode,
  savedToken: string | null,
  nextToken: string | null | undefined,
): string | null {
  // Checking new arrivals must not discard an unfinished historical scan.
  return mode === "latest" && savedToken ? savedToken : nextToken || null;
}
