import type { Transaction } from "../domain";
import type { PaymentSourceRule } from "../../types/payment-source";
import { paymentChannel, paymentSourceKey } from "./payment-sources";

export function paymentIdentityLabel(
  item: Transaction,
  rules: PaymentSourceRule[] = [],
): string {
  const card = item.receipt?.cardIdentity;
  if (card?.status === "identified" || card?.status === "partial")
    return [
      card.issuer,
      card.type === "credit"
        ? "Credit card"
        : card.type === "debit"
          ? "Debit card"
          : "Card",
      card.last4 ? `••${card.last4}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
  if (card?.status === "ambiguous" || card?.status === "unverified")
    return "Funding details need review";
  const named = rules.find((rule) => rule.key === paymentSourceKey(item));
  if (named?.label) return named.label;
  return item.account === "Unidentified account"
    ? `${paymentChannel(item, rules)} · Account not identified`
    : item.account;
}
