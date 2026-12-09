import { adminDb } from "../server";
import { GmailImportError } from "./import-error";

export async function claimGmailSync(
  db: ReturnType<typeof adminDb>,
  owner: string,
  connection: string,
  minInterval = 0,
) {
  const token = crypto.randomUUID();
  const { data, error } = await db.rpc("claim_gmail_sync", {
    p_owner: owner,
    p_connection: connection,
    p_token: token,
    p_min_interval: minInterval,
  });
  if (error)
    throw new GmailImportError(
      "Could not start sync. Check that Gmail sync migrations 006 and 007 have been applied.",
    );
  return data === true ? token : null;
}
export async function releaseGmailSync(
  db: ReturnType<typeof adminDb>,
  owner: string,
  connection: string,
  token: string,
) {
  const { error } = await db
    .from("gmail_connections")
    .update({ sync_lock: null, sync_lock_until: null })
    .eq("id", connection)
    .eq("user_id", owner)
    .eq("sync_lock", token);
  if (error)
    throw new GmailImportError(
      "Could not release the sync. It will resume automatically after a short wait.",
    );
}
