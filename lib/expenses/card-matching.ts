import type { Transaction } from "../domain";
import type { FinancialAccount } from "../../types/account-preview";
import { normalizeCardIssuer } from "../email/card-identity";

export function resolveRegisteredCardIdentities(
  accounts: FinancialAccount[],
  items: Transaction[],
  bindingId: (item: Transaction) => string,
): FinancialAccount[] {
  const result = accounts.map((account) => ({
    ...account,
    bindings: [...account.bindings],
  }));
  const groups = new Map<string, Transaction[]>();
  for (const item of items) {
    const binding = bindingId(item);
    groups.set(binding, [...(groups.get(binding) || []), item]);
  }
  for (const account of result.filter(
    (item) => item.kind === "credit" && item.bank && !item.last4,
  )) {
    const sameIssuerProfiles = result.filter(
      (item) =>
        item.kind === "credit" &&
        normalizeCardIssuer(item.bank) === normalizeCardIssuer(account.bank),
    );
    const endings = new Set(
      items
        .map((item) => item.receipt?.cardIdentity)
        .filter(
          (card) =>
            card?.status === "identified" &&
            card.type === "credit" &&
            card.issuer === normalizeCardIssuer(account.bank),
        )
        .map((card) => card!.last4!),
    );
    if (sameIssuerProfiles.length === 1 && endings.size === 1)
      account.last4 = [...endings][0];
  }
  for (const [binding, rows] of groups) {
    const noCardEvidence = rows.some(
      (item) => item.receipt?.cardIdentity?.status === "not-card",
    );
    const identities = rows
      .map((item) => item.receipt?.cardIdentity)
      .filter((card) => card && card.status !== "not-card");
    if (!identities.length) {
      if (noCardEvidence)
        for (const account of result.filter((item) => item.kind === "credit"))
          account.bindings = account.bindings.filter((id) => id !== binding);
      continue;
    }
    const full = identities.filter((card) => card?.status === "identified");
    const signatures = new Set(
      full.map((card) => `${card!.issuer}:${card!.last4}:${card!.type}`),
    );
    const ambiguous =
      noCardEvidence ||
      identities.some(
        (card) => card?.status === "ambiguous" || card?.status === "unverified",
      ) ||
      signatures.size > 1 ||
      ["issuer", "last4", "type"].some(
        (field) =>
          new Set(
            identities
              .map((card) => card?.[field as "issuer" | "last4" | "type"])
              .filter(Boolean),
          ).size > 1,
      );
    for (const account of result.filter((item) => item.kind === "credit")) {
      const contradictory =
        ambiguous ||
        identities.some(
          (card) =>
            card?.type === "debit" ||
            (card?.issuer &&
              account.bank &&
              normalizeCardIssuer(account.bank) !== card.issuer) ||
            (card?.last4 && account.last4 && account.last4 !== card.last4),
        );
      if (contradictory)
        account.bindings = account.bindings.filter((id) => id !== binding);
    }
    if (ambiguous || signatures.size !== 1) continue;
    const card = full[0]!;
    if (card.type !== "credit") continue;
    const matches = result.filter(
      (account) =>
        account.kind === "credit" &&
        normalizeCardIssuer(account.bank) === card.issuer &&
        account.last4 === card.last4,
    );
    if (matches.length !== 1) continue;
    for (const account of result)
      account.bindings = account.bindings.filter((id) => id !== binding);
    matches[0].bindings.push(binding);
  }
  return result;
}
