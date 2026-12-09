import { type Transaction, type Rule } from "./domain";
import { toMinorUnits } from "./currency";
import { extractPaymentMerchant } from "./email/merchant";
import { assessPaymentEmail, rejectionLabels } from "./email/payment-evidence";
import type { EmailRejectionReason } from "../types/email-assessment";
import { categorySuggestion } from "./expenses/categorization";
import { transactionReview } from "./expenses/review-policy";
import { paymentFunding, paymentMethod } from "./email/payment-funding";
import { readEmailCard } from "./email/card-identity";
import { repaymentFunding } from "./email/card-repayment";
export type ParseResult = {
  transaction: Transaction | null;
  reason?: string;
  rejection?: EmailRejectionReason;
};
// Deliberately conservative: order confirmations and currency mentions are not proof of payment.
export function parsePaymentEmail(
  text: string,
  date: string,
  id: string,
  rules: Rule[] = [],
): ParseResult {
  const assessment = assessPaymentEmail(text);
  if (assessment.status === "excluded")
    return {
      transaction: null,
      reason: rejectionLabels[assessment.reason],
      rejection: assessment.reason,
    };
  let amount: number;
  try {
    amount = toMinorUnits(assessment.amount, assessment.currency || "INR");
  } catch {
    return { transaction: null, reason: "Invalid amount" };
  }
  const merchant =
    assessment.kind === "transfer"
      ? "Credit card repayment"
      : extractPaymentMerchant(text, assessment.kind === "income");
  const suggestion = categorySuggestion(merchant, rules);
  const emailCard = readEmailCard(
    text.split("\n")[0],
    text.split("\n").slice(1).join("\n"),
  );
  const account = text.match(
    /(?:a\/c|account|card)(?:\s*(?:no\.?|number|ending|ending in))?\s*[:*xX• -]*([\d]{4})\b/i,
  )?.[1];
  const reference = text.match(
    /(?:UPI\s*(?:Ref(?:erence)?|Txn)|UTR|transaction\s*(?:id|reference)|ref(?:erence)?(?:\s*no)?)[\s.:#-]*([A-Za-z0-9]{8,40})\b/i,
  )?.[1];
  return {
    transaction: {
      id,
      amount,
      ...(assessment.currency ? { currency: assessment.currency } : {}),
      merchant,
      date,
      category: suggestion.category,
      kind: assessment.kind,
      method: paymentMethod(text),
      account: emailCard.last4
        ? `Account •• ${emailCard.last4}`
        : account
          ? `Account •• ${account}`
          : "Unidentified account",
      source: "Gmail",
      ...transactionReview(
        { merchant, category: suggestion.category },
        suggestion,
        assessment,
      ),
      reference,
      ...paymentFunding(text),
      ...(assessment.kind === "transfer"
        ? {
            ...repaymentFunding(text),
            cardType: undefined,
            category: "Transfer",
            review: true,
            reviewDecision: undefined,
            reviewReasons: ["payment-evidence" as const],
          }
        : {}),
    },
  };
}
