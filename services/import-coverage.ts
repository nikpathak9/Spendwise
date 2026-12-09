import type { ImportCoverageSnapshot } from "@/types/import-coverage";
export async function fetchImportCoverage(
  month: string,
  signal?: AbortSignal,
): Promise<ImportCoverageSnapshot> {
  const response = await fetch(
    `/api/gmail/coverage?month=${encodeURIComponent(month)}`,
    { cache: "no-store", signal },
  );
  if (!response.ok)
    throw new Error("Import coverage could not be loaded. Sign in and retry.");
  return response.json();
}
