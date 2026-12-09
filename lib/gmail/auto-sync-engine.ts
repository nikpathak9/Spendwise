import { z } from "zod";
import type { GmailAutoCursor } from "../../types/gmail-auto-sync";
import type { MessageImportResult } from "./import-message";

const token = z.string().min(1).max(8192);
const historyId = z.string().regex(/^\d+$/);
const cursorSchema = z.object({
  historyId: historyId.optional(),
  historyPage: token.optional(),
  recovery: z
    .object({
      after: z.number().int().positive(),
      before: z.number().int().positive(),
      baseline: historyId,
      page: token.optional(),
    })
    .optional(),
  pending: z
    .object({
      ids: z.array(token),
      nextPage: token.optional(),
      completedHistoryId: historyId,
    })
    .optional(),
});
export function readAutoCursor(value: unknown): GmailAutoCursor {
  const result = cursorSchema.safeParse(value);
  return result.success ? result.data : {};
}
export function hasAutoSyncWork(cursor: GmailAutoCursor) {
  return Boolean(cursor.recovery || cursor.pending || cursor.historyPage);
}
export interface AutoSyncMailbox {
  profile: () => Promise<string>;
  candidates: (
    recovery: NonNullable<GmailAutoCursor["recovery"]>,
  ) => Promise<{ ids: string[]; nextPage?: string }>;
  history: (
    start: string,
    page?: string,
  ) => Promise<{ ids: string[]; historyId: string; nextPage?: string }>;
  importMessage: (id: string) => Promise<MessageImportResult>;
}
export class ExpiredGmailHistory extends Error {}

// The caller saves the returned cursor only after every import in the batch succeeds.
// Replaying a failed batch is safe: database message/reference indexes prevent duplicates.
export async function runAutoSyncBatch(
  saved: GmailAutoCursor,
  mailbox: AutoSyncMailbox,
  now = Date.now(),
) {
  let cursor = structuredClone(saved);
  let checked = 0,
    imported = 0,
    cardDetailsUpdated = 0;
  const process = async (ids: string[]) => {
    for (const id of [...new Set(ids)]) {
      const result = await mailbox.importMessage(id);
      checked++;
      if (result === "automatic" || result === "review") imported++;
      if (result === "card-details") cardDetailsUpdated++;
    }
  };
  const recover = async () => {
    const baseline = await mailbox.profile();
    if (!/^\d+$/.test(baseline))
      throw new Error("Gmail did not return a valid sync position.");
    // Freeze bounds across pages. Capture history BEFORE the scan so arrivals during
    // recovery are caught by the subsequent history scan, with harmless replay.
    cursor = {
      recovery: {
        baseline,
        after: Math.floor(now / 1000) - 90 * 86400,
        before: Math.floor(now / 1000) + 1,
      },
    };
  };
  if (!cursor.historyId && !cursor.recovery) await recover();
  if (!cursor.recovery && !cursor.pending) {
    try {
      const page = await mailbox.history(cursor.historyId!, cursor.historyPage);
      if (!/^\d+$/.test(page.historyId))
        throw new Error("Gmail did not return a valid sync position.");
      if (page.nextPage && page.nextPage === cursor.historyPage)
        throw new Error("Gmail sync could not advance. Retry the scan.");
      cursor.pending = {
        ids: [...new Set(page.ids)],
        nextPage: page.nextPage,
        completedHistoryId: page.historyId,
      };
    } catch (error) {
      if (!(error instanceof ExpiredGmailHistory)) throw error;
      await recover();
    }
  }
  if (cursor.recovery) {
    const page = await mailbox.candidates(cursor.recovery);
    if (page.nextPage && page.nextPage === cursor.recovery.page)
      throw new Error("Gmail sync could not advance. Retry the scan.");
    await process(page.ids);
    cursor = page.nextPage
      ? { recovery: { ...cursor.recovery, page: page.nextPage } }
      : { historyId: cursor.recovery.baseline };
  } else if (cursor.pending) {
    const pending = cursor.pending;
    await process(pending.ids.slice(0, 15));
    if (pending.ids.length > 15)
      cursor.pending = { ...pending, ids: pending.ids.slice(15) };
    else
      cursor = pending.nextPage
        ? { historyId: cursor.historyId, historyPage: pending.nextPage }
        : { historyId: pending.completedHistoryId };
  }
  return {
    cursor,
    checked,
    imported,
    cardDetailsUpdated,
    hasMore: hasAutoSyncWork(cursor),
  };
}
