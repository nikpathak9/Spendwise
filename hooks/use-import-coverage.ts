"use client";
import { useEffect, useState } from "react";
import { fetchImportCoverage } from "@/services/import-coverage";
import type { ImportCoverageSnapshot } from "@/types/import-coverage";

export function useImportCoverage(
  owner: string | null,
  month: string,
  enabled: boolean,
) {
  const key = `${owner}:${month}`;
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{
    key: string;
    data?: ImportCoverageSnapshot;
    error?: string;
  } | null>(null);
  useEffect(() => {
    if (!owner || !enabled) return;
    let controller: AbortController | null = null;
    let inFlight = false;
    const refresh = () => {
      if (inFlight) return;
      inFlight = true;
      const request = new AbortController();
      controller = request;
      setLoaded(null);
      void fetchImportCoverage(month, request.signal)
        .then((data) => {
          if (!request.signal.aborted) setLoaded({ key, data });
        })
        .catch(() => {
          if (!request.signal.aborted)
            setLoaded({
              key,
              error: "Import coverage could not be loaded. Sign in and retry.",
            });
        })
        .finally(() => {
          inFlight = false;
        });
    };
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      controller?.abort();
      window.removeEventListener("focus", refresh);
    };
  }, [owner, month, key, enabled, attempt]);
  return {
    mode: !owner ? ("demo" as const) : ("live" as const),
    loading: Boolean(owner && enabled && loaded?.key !== key),
    data: loaded?.key === key ? loaded.data : undefined,
    error: loaded?.key === key ? loaded.error : undefined,
    retry: () => setAttempt((value) => value + 1),
  };
}
