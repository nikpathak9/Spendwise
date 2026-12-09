import type {
  GmailConnection,
  GmailReprocessResult,
  GmailSyncResult,
  GmailSyncMode,
  GmailCardReadResult,
  GmailMonthImportResult,
} from "@/types/workspace";
import type { PaymentReceipt } from "@/types/payment-receipt";
import type { GmailAutoSyncResult } from "@/types/gmail-auto-sync";
export function autoSyncGmailConnection(connectionId: string) {
  return request<GmailAutoSyncResult>("/api/gmail/auto-sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ connectionId }),
  });
}
async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "The Gmail request failed.");
  return data as T;
}
export async function fetchGmailConnections() {
  const result = await request<{ connections: GmailConnection[] }>(
    "/api/gmail/connections",
  );
  return result.connections;
}
export function syncGmailConnection(
  connectionId: string,
  mode: GmailSyncMode = "latest",
) {
  return request<GmailSyncResult>("/api/gmail/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ connectionId, mode }),
  });
}
export function disconnectGmailConnection(id: string) {
  return request<{ ok: boolean }>("/api/gmail/connections", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
  });
}
export function readGmailCardDetails(connectionId: string, after?: string) {
  return request<GmailCardReadResult>("/api/gmail/card-details", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ connectionId, after }),
  });
}
export function importGmailMonth(
  connectionId: string,
  month: string,
  pageToken?: string,
  scanId?: string,
) {
  return request<GmailMonthImportResult>("/api/gmail/import-month", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ connectionId, month, pageToken, scanId }),
  });
}
export function reprocessGmailConnection(connectionId: string, after?: string) {
  return request<GmailReprocessResult>("/api/gmail/reprocess", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ connectionId, after }),
  });
}
export async function fetchPaymentReceipt(
  transactionId: string,
  signal?: AbortSignal,
) {
  const result = await request<{ receipt: PaymentReceipt }>(
    `/api/gmail/receipt?transactionId=${encodeURIComponent(transactionId)}`,
    { signal, cache: "no-store" },
  );
  return result.receipt;
}
