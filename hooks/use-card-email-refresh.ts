"use client";
import { useState } from "react";
import type { GmailConnection, Notify } from "@/types/workspace";
import type { RunAction } from "./use-async-action";
import { readGmailCardDetails } from "@/services/gmail-client";

export function useCardEmailRefresh(
  run: RunAction,
  notify: Notify,
  reload: () => Promise<void>,
) {
  const [report, setReport] = useState("");
  async function refresh(connection: GmailConnection) {
    return run(async () => {
      let cursor: string | undefined;
      let checked = 0,
        identified = 0,
        unresolved = 0,
        unavailable = 0;
      setReport("Reading card details from imported payment emails…");
      try {
        while (true) {
          const result = await readGmailCardDetails(connection.id, cursor);
          checked += result.checked;
          identified += result.identified;
          unresolved += result.unresolved;
          unavailable += result.unavailable;
          setReport(
            `Read ${checked} card-related emails; ${identified} contain bank, type and last-four details. Still checking…`,
          );
          if (!result.hasMore) break;
          if (!result.cursor || result.cursor === cursor)
            throw new Error("Card reading stopped. It is safe to retry.");
          cursor = result.cursor;
        }
      } catch (error) {
        setReport(
          "Card reading stopped before finishing. Saved details are retained; you can retry.",
        );
        throw error;
      } finally {
        await reload();
      }
      const summary = `Read ${checked} card-related emails: ${identified} complete identities, ${unresolved} incomplete or unverified.${unavailable ? ` ${unavailable} emails unavailable.` : ""} Matched alerts are linked to registered cards; uncertain alerts are left for review.`;
      setReport(summary);
      notify(summary);
    });
  }
  return { refresh, report };
}
