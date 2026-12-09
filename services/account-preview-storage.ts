import { z } from "zod";
import type { AccountPreviewSettings } from "@/types/account-preview";

const schema = z.object({
  accounts: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(["bank", "credit"]),
      name: z.string().max(80),
      bank: z.string().max(80),
      last4: z.string().regex(/^(?:\d{4})?$/),
      bindings: z.array(z.string()),
    }),
  ),
});
export function readAccountPreview(
  storage: Pick<Storage, "getItem">,
  owner: string,
): AccountPreviewSettings {
  try {
    const result = schema.safeParse(
      JSON.parse(
        storage.getItem(`spendwise-account-preview-v1:${owner}`) || "null",
      ),
    );
    if (result.success) return result.data;
  } catch {
    /* Keep reading the legacy cache key so existing account profiles can migrate. */
  }
  return { accounts: [] };
}
export function writeAccountPreview(
  storage: Pick<Storage, "setItem">,
  owner: string,
  value: AccountPreviewSettings,
) {
  storage.setItem(
    `spendwise-account-preview-v1:${owner}`,
    JSON.stringify(value),
  );
}
