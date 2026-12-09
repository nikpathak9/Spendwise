import type {
  EmailRejectionReason,
  PaymentAssessment,
} from "../../types/email-assessment";
import { emailAmountCurrency, emailAmountPattern } from "./amount";
import { isCurrency } from "../currency";
import type { Currency } from "../../types/currency";
import { isCardRepayment } from "./card-repayment";

export const rejectionLabels: Record<EmailRejectionReason, string> = {
  promotion: "Promotional offer, not a payment receipt",
  reminder: "Payment reminder or upcoming payment",
  statement: "Statement or bill, not an individual payment",
  authentication: "Authentication message",
  unsuccessful: "Failed, pending, or declined payment",
  "amount-mismatch": "Imported amount does not match the payment receipt",
  "user-excluded": "Excluded by you as a non-payment",
  "not-confirmed": "No completed payment could be verified",
  "unsupported-currency":
    "Foreign-currency payment; INR amount is not provided",
};

const amount = emailAmountPattern;
const tense = String.raw`(?:has\s+been|have\s+been|was|is|successfully|has\s+successfully\s+been)?\s*`;
const patterns: [RegExp, "expense" | "income" | "refund"][] = [
  [
    new RegExp(
      String.raw`\breceived\s+(?:your\s+|a\s+)?payment\s+of\s+${amount}`,
      "gi",
    ),
    "income",
  ],
  [
    new RegExp(
      String.raw`\b(?:using|used)\s+(?:your\s+)?(?:[\p{L}.]+\s+){0,5}(?:credit|debit)\s+card(?:\s+(?:ending(?:\s+in)?|no\.?|number))?\s*[:*xX•\d -]{0,32}\s+(?:for|towards)\s+(?:a\s+transaction\s+of\s+)?${amount}`,
      "giu",
    ),
    "expense",
  ],
  [
    new RegExp(
      String.raw`\b(?:credit|debit)\s+card(?:\s+(?:ending(?:\s+in)?|no\.?|number))?\s*[:*xX•\d -]{0,32}\s+(?:has\s+been\s+|was\s+)?used\s+for\s+(?:a\s+transaction\s+of\s+)?${amount}`,
      "gi",
    ),
    "expense",
  ],
  [
    new RegExp(
      String.raw`\b(?:payment|purchase|transaction)\s+(?:of\s+|for\s+)${amount}\s*${tense}(?:made|approved|completed|successful)\b`,
      "gi",
    ),
    "expense",
  ],
  [
    new RegExp(
      String.raw`\byou\s+(?:have\s+)?(?:made|completed)\s+(?:a\s+)?(?:payment|purchase|transaction)\s+(?:of\s+|for\s+)${amount}`,
      "gi",
    ),
    "expense",
  ],
  [
    new RegExp(
      String.raw`\brefund(?:ed)?\s+(?:of\s+)?${amount}\s*${tense}(?:credited|refunded|completed)\b`,
      "gi",
    ),
    "refund",
  ],
  [new RegExp(String.raw`${amount}\s*${tense}refunded\b`, "gi"), "refund"],
  [
    new RegExp(
      String.raw`${amount}\s*${tense}(?:debited|spent|paid|deducted)\b`,
      "gi",
    ),
    "expense",
  ],
  [
    new RegExp(
      String.raw`\b(?:spent|paid)\s+(?:(?:an?\s+amount\s+)?of\s+)?${amount}`,
      "gi",
    ),
    "expense",
  ],
  [
    new RegExp(
      String.raw`\b(?:debited|deducted)\s+(?:with\s+|by\s+|for\s+)?${amount}`,
      "gi",
    ),
    "expense",
  ],
  [
    new RegExp(
      String.raw`\bpayment\s+(?:of\s+)?${amount}\s*${tense}(?:successful|successfully\s+completed|completed)\b`,
      "gi",
    ),
    "expense",
  ],
  [
    new RegExp(
      String.raw`\b(?:payment|purchase|transaction)\s+${tense}(?:successful|completed)\s*(?:for\s+|of\s+|[:\-]\s*)?${amount}`,
      "gi",
    ),
    "expense",
  ],
  [
    new RegExp(String.raw`${amount}\s*${tense}(?:credited|received)\b`, "gi"),
    "income",
  ],
  [
    new RegExp(String.raw`\bcredited\s+(?:with\s+|by\s+)?${amount}`, "gi"),
    "income",
  ],
  [
    new RegExp(
      String.raw`\breceived\s+(?:a\s+payment\s+of\s+)?${amount}`,
      "gi",
    ),
    "income",
  ],
  [
    new RegExp(
      String.raw`\bpayment\s+status\s*[:\t]\s*(?:success(?:ful)?|completed)\b[\s\S]{0,80}?\bamount\s*[:\t]\s*${amount}`,
      "gi",
    ),
    "expense",
  ],
  [
    new RegExp(
      String.raw`\bamount\s*[:\t]\s*${amount}[\s\S]{0,80}?\bpayment\s+status\s*[:\t]\s*(?:success(?:ful)?|completed)\b`,
      "gi",
    ),
    "expense",
  ],
];

function isHypothetical(text: string, index: number, length: number): boolean {
  const before = text
    .slice(Math.max(0, index - 110), index)
    .replace(/\b(?:we\s+)?would\s+like\s+to\s+inform\s+you\s+that\s*$/i, "");
  const matched = text.slice(index, index + length);
  const after = text.slice(index + length, index + length + 35);
  return (
    /\b(?:will|would|could|may|might|shall|should|can|not|never|cannot|hasn't|wasn't|isn't|didn't|scheduled)\b(?:\s+\w+){0,5}\s*$/i.test(
      before,
    ) ||
    /\b(?:if|when|once|unless|example|illustration|last\s+payment|previous\s+payment|last\s+month|payment\s+history)\b[^.!?\n]{0,90}$/i.test(
      before,
    ) ||
    /\b(?:get|earn|win|up\s+to|upto)\s*$/i.test(before) ||
    /\b(?:last\s+payment|previous\s+payment|last\s+month|payment\s+history)\b[\s\S]{0,90}$/i.test(
      before,
    ) ||
    /\b(?:will|would|may|not|pending|failed|declined|unsuccessful)\b/i.test(
      matched,
    ) ||
    /^\s*(?:tomorrow|next\s+(?:week|month)|upon\s+payment|if\s+you\s+pay)\b/i.test(
      after,
    ) ||
    /^\s*(?:will|would|may|might|shall|could|can)\s+(?:be|have)\b/i.test(after)
  );
}

export function assessPaymentEmail(input: string): PaymentAssessment {
  const text = input.replace(/\r/g, "").replace(/[ \t]+/g, " ");
  const subject = text.split("\n")[0].trim();
  const reject = (reason: EmailRejectionReason): PaymentAssessment => ({
    status: "excluded",
    reason,
  });
  if (
    /\b(?:OTP|one[ -]time\s+password|verification\s+code)\b/i.test(subject) ||
    /\b(?:your\s+OTP|OTP\s+(?:is|:)|verification\s+code\s*[:\-])\s*\d{4,8}\b/i.test(
      text,
    )
  )
    return reject("authentication");
  if (
    /\b(?:reminder|overdue|payment\s+due|amount\s+due|minimum\s+due|bill\s+due|pay\s+now|renewal\s+notice|upcoming\s+(?:payment|debit)|auto[- ]?debit\s+(?:alert|notice|reminder)|autopay\s+(?:reminder|scheduled))\b/i.test(
      subject,
    ) ||
    /\b(?:bill|payment|premium|EMI|subscription)\b.{0,45}\b(?:is\s+due|due\s+on|due\s+date|expires|expiring)\b/i.test(
      subject,
    )
  )
    return reject("reminder");
  if (
    /\b(?:statement|bill\s+generated|billing\s+summary|monthly\s+summary)\b/i.test(
      subject,
    ) &&
    !/\b(?:payment\s+(?:received|successful|completed)|bill\s+paid)\b/i.test(
      subject,
    )
  )
    return reject("statement");
  if (
    /\b(?:exclusive\s+(?:offer|deal)|special\s+offer|limited[- ]time|pre[- ]?approved|apply\s+now|cashback\s+offer|offer\s+for\s+you|sale\s+is\s+live|discount|win\s+(?:up\s+to|INR|Rs|₹)|earn\s+cashback)\b/i.test(
      subject,
    ) ||
    /\b(?:get|unlock|enjoy|grab|claim)\b.{0,70}\b(?:offer|cashback|discount|insurance|cover|reward|benefit|credit\s+limit)\b/i.test(
      subject,
    )
  )
    return reject("promotion");
  if (
    /\b(?:payment|transaction|transfer)\b.{0,45}\b(?:failed|declined|pending|unsuccessful)\b/i.test(
      subject,
    )
  )
    return reject("unsuccessful");

  // Instructions and old quoted messages are not evidence of a new payment.
  const evidence = text.split(
    /(?:^|\n)\s*(?:if\s+you\s+did\s+not|important\s+note|what\s+you\s+can\s+do|need\s+help|warm\s+regards|terms\s+(?:and|&)\s+conditions|disclaimer|frequently\s+asked|payment\s+history|previous\s+transactions|for\s+example\s*:|on\s+.+\s+wrote\s*:|[-]{2,}\s*forwarded)/i,
  )[0];
  const cardCurrency = evidence.match(
    /\b(?:credit|debit)\s+card\s*[*xX•\d -]{0,32}\s+(?:has\s+been\s+|was\s+)?used\s+for\s+(?:a\s+transaction\s+of\s+)?([A-Z]{3})\s+\d[\d,.]*/i,
  )?.[1];
  if (cardCurrency && !isCurrency(cardCurrency.toUpperCase()))
    return reject("unsupported-currency");
  const matches: {
    index: number;
    amount: string;
    currency: Currency;
    kind: "expense" | "income" | "refund";
  }[] = [];
  for (const [pattern, kind] of patterns) {
    for (const match of evidence.matchAll(pattern)) {
      if (isHypothetical(evidence, match.index, match[0].length)) continue;
      const context = evidence.slice(
        Math.max(0, match.index - 120),
        match.index + match[0].length,
      );
      matches.push({
        index: match.index,
        amount: match[1],
        currency: emailAmountCurrency(match[0]),
        kind:
          kind === "income" && /\b(?:refund|reversal)\b/i.test(context)
            ? "refund"
            : kind,
      });
    }
  }
  // Some HDFC card receipts place the amount in a table rather than a sentence.
  // Support that exact completed-payment title, excluding balance/limit fields.
  if (
    /^(?:a\s+)?payment\s+(?:was|has\s+been)\s+made\s+using\s+your\s+(?:credit|debit)\s+card[.!]?$/i.test(
      subject,
    )
  ) {
    const cardAmounts = [...evidence.matchAll(new RegExp(amount, "gi"))].filter(
      (match) => {
        const before = evidence.slice(
          Math.max(0, match.index - 75),
          match.index,
        );
        return (
          !isHypothetical(evidence, match.index, match[0].length) &&
          !/\b(?:balance|available\s+(?:credit\s+)?limit|credit\s+limit|cashback|reward|insurance\s+cover)\b(?:(?!(?:INR|Rs\.?|₹))[\s\S]){0,45}$/i.test(
            before,
          )
        );
      },
    );
    const distinctAmounts = [
      ...new Map(
        cardAmounts.map((match) => [
          `${emailAmountCurrency(match[0])}:${Number(match[1].replace(/,/g, ""))}`,
          match,
        ]),
      ).values(),
    ];
    if (distinctAmounts.length === 1)
      matches.push({
        index: distinctAmounts[0].index,
        amount: distinctAmounts[0][1],
        currency: emailAmountCurrency(distinctAmounts[0][0]),
        kind: "expense",
      });
  }
  matches.sort((a, b) => a.index - b.index);
  if (matches.length)
    return {
      status: "payment",
      amount: matches[0].amount,
      ...(matches[0].currency !== "INR"
        ? { currency: matches[0].currency }
        : {}),
      kind:
        matches[0].kind !== "refund" && isCardRepayment(evidence)
          ? "transfer"
          : matches[0].kind,
      ...(new Set(
        matches.map(
          (match) =>
            `${match.currency}:${Number(match.amount.replace(/,/g, ""))}:${match.kind}`,
        ),
      ).size > 1
        ? { multiplePayments: true as const }
        : {}),
    };
  if (
    /\b(?:please\s+pay|pay\s+now|payment\s+due|minimum\s+(?:amount\s+)?due|total\s+amount\s+due|reminder|overdue|will\s+be\s+debited|scheduled\s+(?:payment|debit)|upcoming\s+payment)\b/i.test(
      evidence,
    )
  )
    return reject("reminder");
  if (
    /\b(?:offer|cashback|apply\s+now|pre[- ]?approved|credit\s+limit|insurance\s+cover|sum\s+assured|limited\s+time|discount|coupon|eligible|earn\s+up\s+to)\b/i.test(
      evidence,
    )
  )
    return reject("promotion");
  if (
    /\b(?:failed|declined|pending|unsuccessful|initiated|refund\s+requested)\b/i.test(
      evidence,
    )
  )
    return reject("unsuccessful");
  return reject("not-confirmed");
}
