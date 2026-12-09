import { emailAmountLiteralPattern } from "./amount";
// A card mentioned as the destination is different from a card used to buy
// something. Only explicit settlement wording can change a completed payment.
export function isCardRepayment(text: string) {
  const evidence = text.split(
    /(?:^|\n)\s*(?:if\s+you\s+did\s+not|important\s+note|need\s+help|warm\s+regards|disclaimer|terms\s+(?:and|&))/i,
  )[0];
  return evidence
    .replace(/\bRs\.\s*/gi, "Rs ")
    .split(/\n|[.!?](?:\s|$)/)
    .some(
      (clause) =>
        new RegExp(emailAmountLiteralPattern, "i").test(clause) &&
        /\b(?:paid|debited|received|credited|completed|successful)\b/i.test(
          clause,
        ) &&
        /\b(?:towards|to)\s+(?:your\s+)?(?:(?:HDFC|ICICI|SBI|Axis|Kotak|IDFC|First|Bank)\s+){0,4}credit\s+card\s+(?:bill|account|ending|number|no\b)/i.test(
          clause,
        ),
    );
}
export function repaymentFunding(text: string) {
  const evidence = text.split(
    /(?:^|\n)\s*(?:if\s+you\s+did\s+not|important\s+note|need\s+help|warm\s+regards|disclaimer|terms\s+(?:and|&))/i,
  )[0];
  const last4 = evidence.match(
    /\bfrom\s+(?:your\s+)?(?:(?:HDFC|ICICI|SBI|Axis|Kotak|Bank)\s+){0,3}(?:account|a\/c)(?:\s+(?:ending(?:\s+in)?|number|no\.?))?\s*[:*xX• -]*(\d{4})\b/i,
  )?.[1];
  return {
    method: /\bUPI\b/i.test(evidence)
      ? ("UPI" as const)
      : ("Bank transfer" as const),
    account: last4 ? `Account •• ${last4}` : "Unidentified account",
  };
}
