import type { Currency } from "./currency";
export type EmailRejectionReason =
  | "promotion"
  | "reminder"
  | "statement"
  | "authentication"
  | "unsuccessful"
  | "amount-mismatch"
  | "user-excluded"
  | "unsupported-currency"
  | "not-confirmed";

export type PaymentAssessment =
  | {
      status: "payment";
      amount: string;
      currency?: Currency;
      kind: "expense" | "income" | "refund" | "transfer";
      multiplePayments?: true;
    }
  | { status: "excluded"; reason: EmailRejectionReason };

export type ImportReview = {
  status: "excluded" | "kept";
  reason?: EmailRejectionReason;
  checkedAt: string;
};
