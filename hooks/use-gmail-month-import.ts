"use client";
import { useRef, useState } from "react";
import type { GmailConnection, Notify } from "@/types/workspace";
import type { RunAction } from "./use-async-action";
import { importGmailMonth } from "@/services/gmail-client";
import { monthLabel } from "@/lib/dates";
import { errorMessage } from "@/lib/errors";

export function useGmailMonthImport(
  run: RunAction,
  notify: Notify,
  reload: () => Promise<void>,
) {
  const job = useRef<{
    key: string;
    pageToken?: string;
    scanId?: string;
    checked: number;
    imported: number;
    categorized: number;
    review: number;
    updated: number;
    seen: Set<string>;
  } | null>(null);
  const [report, setReport] = useState<{
    connectionId: string;
    text: string;
  } | null>(null);
  async function scan(connection: GmailConnection, month: string) {
    return run(async () => {
      const key = `${connection.id}:${month}`;
      const progress =
        job.current?.key === key
          ? job.current
          : {
              key,
              checked: 0,
              imported: 0,
              categorized: 0,
              review: 0,
              updated: 0,
              seen: new Set<string>(),
            };
      job.current = progress;
      const title = monthLabel(month);
      const show = (text: string) =>
        setReport({ connectionId: connection.id, text });
      show(
        `Scanning payment alerts for ${title}… Keep this page open while the scan runs.`,
      );
      try {
        while (true) {
          const result = await importGmailMonth(
            connection.id,
            month,
            progress.pageToken,
            progress.scanId,
          );
          progress.checked += result.checked;
          progress.scanId = result.scanId;
          progress.imported += result.imported;
          progress.categorized += result.autoCategorized;
          progress.review += result.needsReview;
          progress.updated += result.cardDetailsUpdated;
          show(
            `${title}: checked ${progress.checked} candidate emails, imported ${progress.imported} payments. Still scanning…`,
          );
          if (!result.nextPageToken) break;
          if (progress.seen.has(result.nextPageToken))
            throw new Error(
              "Monthly scan stopped. It is safe to rescan this month.",
            );
          progress.seen.add(result.nextPageToken);
          progress.pageToken = result.nextPageToken;
        }
      } catch (error) {
        const restart =
          /changed|expired|Reload|start this monthly scan again/i.test(
            errorMessage(error),
          );
        if (restart) job.current = null;
        show(
          `${title}: scan stopped after ${progress.checked} candidate emails. ${progress.imported} payments were saved. ${errorMessage(error)} Select Import month to ${restart ? "restart safely" : "resume"}.`,
        );
        throw error;
      } finally {
        await reload();
      }
      const summary = `${title}: finished checking ${progress.checked} candidate emails. Imported ${progress.imported} payments; ${progress.categorized} categorized automatically and ${progress.review} need review.${progress.updated ? ` Refreshed card details on ${progress.updated} existing payments.` : ""} Existing payments and your corrections were retained.`;
      job.current = null;
      show(summary);
      notify(summary);
    });
  }
  return { scan, report };
}
