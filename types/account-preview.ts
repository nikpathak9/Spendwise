import type { PaymentChannel } from "./payment-source";
import type { Currency } from "./currency";
export type AccountKind = "bank" | "credit";
export type AccountScope =
  "all" | "bank" | "credit" | "unassigned" | `account:${string}`;
export type FinancialAccount = {
  id: string;
  kind: AccountKind;
  name: string;
  bank: string;
  last4: string;
  bindings: string[];
};
export type AccountPreviewSettings = {
  accounts: FinancialAccount[];
};
export type AccountFundingSource = {
  id: string;
  key: string;
  channel: PaymentChannel;
  name: string;
  account: string;
};
export type FinancialAccountSummary = FinancialAccount & {
  spending: number;
  foreignSpending: { currency: Currency; spending: number; payments: number }[];
  payments: number;
  reviewCount: number;
  methods: string[];
  upiIds: string[];
};
