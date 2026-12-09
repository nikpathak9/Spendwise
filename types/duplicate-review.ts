import type { Transaction } from "../lib/domain";

export type DuplicateKeepDecision = {
  otherId: string;
  ownVersion: string;
  otherVersion: string;
  reviewedAt: string;
};
export type DuplicateMerge = {
  keptId: string;
  mergedAt: string;
  keptBefore: Transaction;
  keptAfter: Transaction;
};
export type DuplicateCandidate = {
  key: string;
  first: Transaction;
  second: Transaction;
  reasons: string[];
  strength: "reference" | "possible";
};
export type DuplicateUpdate = {
  before: [Transaction, Transaction];
  after: [Transaction, Transaction];
};
