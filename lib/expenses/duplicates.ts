import type { Transaction } from "../domain";
import type {
  DuplicateCandidate,
  DuplicateUpdate,
} from "../../types/duplicate-review";
import { merchantIdentity } from "./merchant-summary";
import { transactionCardType } from "./payment-sources";
import { isActiveTransaction } from "./visibility";
import { currencyOf, isInr } from "../currency";

const reference = (value?: string) => {
  const normalized = value?.trim().toUpperCase().replace(/\s+/g, "");
  return normalized && !/^(?:N\/?A|UNKNOWN|-)$/i.test(normalized)
    ? normalized
    : undefined;
};
export function duplicateVersion(t: Transaction): string {
  return JSON.stringify([
    t.amount,
    t.kind,
    t.date,
    t.method,
    t.account.trim().toLowerCase(),
    t.merchant.trim().toLowerCase(),
    reference(t.reference),
    t.messageId,
    t.connectionId,
    t.cardType,
    t.payerUpiId,
    ...(!isInr(t) ? [currencyOf(t)] : []),
  ]);
}
export function duplicatePairKey(a: Transaction, b: Transaction): string {
  return [a.id, b.id].sort().join(":");
}
export function keptSeparate(a: Transaction, b: Transaction): boolean {
  return Boolean(
    a.duplicateKeptWith?.some(
      (decision) =>
        decision.otherId === b.id &&
        decision.ownVersion === duplicateVersion(a) &&
        decision.otherVersion === duplicateVersion(b),
    ) ||
    b.duplicateKeptWith?.some(
      (decision) =>
        decision.otherId === a.id &&
        decision.ownVersion === duplicateVersion(b) &&
        decision.otherVersion === duplicateVersion(a),
    ),
  );
}
function compatibleAccounts(a: Transaction, b: Transaction): boolean {
  if (
    a.payerUpiId &&
    b.payerUpiId &&
    a.payerUpiId.toLowerCase() !== b.payerUpiId.toLowerCase()
  )
    return false;
  const firstType = transactionCardType(a),
    secondType = transactionCardType(b);
  if (
    a.method === "Card" &&
    firstType &&
    secondType &&
    firstType !== secondType
  )
    return false;
  const first = a.account.match(/\b\d{4}\b/)?.[0],
    second = b.account.match(/\b\d{4}\b/)?.[0];
  if (first && second && first !== second) return false;
  const bank = (account: string) =>
    account
      .toLowerCase()
      .replace(
        /\b(?:account|card|credit|debit|bank|unidentified|ending)\b|[^\p{L}]/gu,
        "",
      )
      .trim();
  const firstBank = bank(a.account),
    secondBank = bank(b.account);
  return !firstBank || !secondBank || firstBank === secondBank;
}
export function duplicateCandidate(
  a: Transaction,
  b: Transaction,
): DuplicateCandidate | null {
  if (
    a.id === b.id ||
    !isActiveTransaction(a) ||
    !isActiveTransaction(b) ||
    a.amount !== b.amount ||
    currencyOf(a) !== currencyOf(b) ||
    a.kind !== b.kind
  )
    return null;
  const firstRef = reference(a.reference),
    secondRef = reference(b.reference);
  if (firstRef && secondRef && firstRef !== secondRef) return null;
  const sameReference = Boolean(firstRef && firstRef === secondRef);
  const sameMessage = Boolean(
    a.messageId &&
    a.connectionId &&
    a.messageId === b.messageId &&
    a.connectionId === b.connectionId,
  );
  if (sameReference || sameMessage)
    return {
      key: duplicatePairKey(a, b),
      first: a,
      second: b,
      strength: "reference",
      reasons: [
        sameMessage ? "Same Gmail message" : "Same transaction reference / UTR",
        "Same amount and transaction type",
      ],
    };
  if (
    a.date !== b.date ||
    a.method !== b.method ||
    !compatibleAccounts(a, b) ||
    merchantIdentity(a).key !== merchantIdentity(b).key
  )
    return null;
  return {
    key: duplicatePairKey(a, b),
    first: a,
    second: b,
    strength: "possible",
    reasons: [
      "Same amount, merchant and date",
      "Compatible payment method and account",
      ...(a.source !== b.source
        ? [`One ${a.source} entry and one ${b.source} entry`]
        : []),
    ],
  };
}
export function findDuplicateCandidates(
  items: Transaction[],
  includeKept = false,
): DuplicateCandidate[] {
  const buckets = new Map<string, Transaction[]>();
  const found: DuplicateCandidate[] = [];
  for (const item of items) {
    if (!isActiveTransaction(item)) continue;
    const key = `${item.kind}:${currencyOf(item)}:${item.amount}`;
    const bucket = buckets.get(key) || [];
    for (const other of bucket) {
      const candidate = duplicateCandidate(other, item);
      if (candidate && (includeKept || !keptSeparate(other, item)))
        found.push(candidate);
    }
    bucket.push(item);
    buckets.set(key, bucket);
  }
  return found.sort((a, b) =>
    a.strength === b.strength
      ? b.first.date.localeCompare(a.first.date)
      : a.strength === "reference"
        ? -1
        : 1,
  );
}
export function preferredMergeRecords(
  a: Transaction,
  b: Transaction,
): [Transaction, Transaction] {
  if (a.source === "Gmail" && b.source !== "Gmail") return [a, b];
  if (b.source === "Gmail" && a.source !== "Gmail") return [b, a];
  if (b.reviewDecision === "user" && a.reviewDecision !== "user") return [b, a];
  return [a, b];
}
export function preferredMergeCategory(a: Transaction, b: Transaction): string {
  const candidates = [a, b].filter(
    (t) => t.category.trim() && t.category !== "Uncategorized",
  );
  return (
    candidates.find((t) => t.reviewDecision === "user" || t.source === "Manual")
      ?.category ||
    candidates[0]?.category ||
    "Uncategorized"
  );
}
export function keepDuplicatePair(
  a: Transaction,
  b: Transaction,
  reviewedAt: string,
): DuplicateUpdate {
  if (!duplicateCandidate(a, b))
    throw new Error(
      "These records no longer match. Refresh the duplicate review.",
    );
  return {
    before: [a, b],
    after: [
      {
        ...a,
        duplicateKeptWith: [
          ...(a.duplicateKeptWith || []).filter(
            (decision) => decision.otherId !== b.id,
          ),
          {
            otherId: b.id,
            ownVersion: duplicateVersion(a),
            otherVersion: duplicateVersion(b),
            reviewedAt,
          },
        ],
      },
      b,
    ],
  };
}
export function reopenDuplicatePair(
  a: Transaction,
  b: Transaction,
): DuplicateUpdate {
  const remove = (t: Transaction, other: Transaction): Transaction => ({
    ...t,
    duplicateKeptWith: (t.duplicateKeptWith || []).filter(
      (decision) => decision.otherId !== other.id,
    ),
  });
  return { before: [a, b], after: [remove(a, b), remove(b, a)] };
}
export function mergeDuplicatePair(
  a: Transaction,
  b: Transaction,
  category: string,
  mergedAt: string,
): DuplicateUpdate {
  if (!duplicateCandidate(a, b))
    throw new Error(
      "These records no longer match. Refresh the duplicate review.",
    );
  if (![a.category, b.category].includes(category))
    throw new Error("Choose a category from the two records before merging.");
  const [kept, removed] = preferredMergeRecords(a, b);
  const keptAfter = { ...kept, category };
  const removedAfter: Transaction = {
    ...removed,
    duplicateMerge: { keptId: kept.id, mergedAt, keptBefore: kept, keptAfter },
  };
  return { before: [kept, removed], after: [keptAfter, removedAfter] };
}
export function undoDuplicateMerge(
  kept: Transaction,
  removed: Transaction,
): DuplicateUpdate {
  const merge = removed.duplicateMerge;
  if (!merge || merge.keptId !== kept.id)
    throw new Error("This merge is no longer available.");
  if (kept.duplicateMerge)
    throw new Error(
      "Undo the newer merge involving the retained payment first.",
    );
  const { duplicateMerge: _merge, ...restored } = removed;
  // Preserve subsequent edits; only restore the earlier category when untouched.
  const unchanged = JSON.stringify(kept) === JSON.stringify(merge.keptAfter);
  return {
    before: [kept, removed],
    after: [unchanged ? merge.keptBefore : kept, restored],
  };
}
