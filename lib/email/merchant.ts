import { emailAmountLiteralPattern } from "./amount";
const stop =
  /\s+(?:on|via|using|ref(?:erence)?|UPI\s+(?:ref|txn|transaction)|with|for|dated|at\s+\d|transaction\s+(?:id|reference))\b|\n|;|\.(?:\s|$)/i;

function merchantValue(raw: string): string | null {
  const value = raw
    .split(stop)[0]
    .replace(
      /^(?:the\s+merchant\s*:?\s*|merchant\s*:?\s*|VPA\s*:?\s*|M\/s\.?\s*)/i,
      "",
    )
    .replace(/^[\s:()"']+|[\s,.:()"']+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!value || value.length > 120 || !/[\p{L}]/u.test(value)) return null;
  if (
    /^(?:your\b|our\b|you\b|us\b|we\b|dear\b|customer\b|account\b|a\/c\b|card\b|bank\b|Rs\.?\b|INR\b|support\b|help\b|book a\b|re-?send\b|make a request\b|cancel your\b|report\b|block\b|log in\b|the\s+['"]|learn\b|know\b|avail\b|get\b|ensure\b|visit\b|click\b|the merchant\b|unknown recipient\b)/i.test(
      value,
    )
  )
    return null;
  if (
    /^(?:HDFC|ICICI|Axis|SBI|State Bank of India|Kotak|Yes|IDFC First)\s*(?:Bank)?$/i.test(
      value,
    )
  )
    return null;
  return value;
}

export function isInvalidPaymentMerchant(value: string): boolean {
  return merchantValue(value) === null;
}

function firstMerchant(text: string, pattern: RegExp): string | null {
  for (const match of text.matchAll(pattern)) {
    const value = merchantValue(match[1]);
    if (value) return value;
  }
  return null;
}

export function extractPaymentMerchant(text: string, income = false): string {
  text = text.replace(/\r/g, "").replace(/\bRs\.\s*/gi, "Rs ");
  // Labelled receipt fields take precedence over prose and email footers.
  const labelled = firstMerchant(
    text,
    /(?:^|\n)\s*(?:(?:from\s+)?merchant(?:\s+name)?|payee(?:\s+name)?|beneficiary(?:\s+name)?|recipient(?:\s+name)?|paid\s+to|received\s+from)[ \t]*(?::|\n|\t)\s*([^\n]+)/gi,
  );
  if (labelled) return labelled;
  const cardPayee = firstMerchant(
    text,
    /\b(?:debited|spent|paid)\s+(?:from|using)\s+(?:your\s+)?(?:[A-Za-z]+\s+){0,4}(?:credit|debit)\s+card(?:\s+(?:ending(?:\s+(?:in|with))?|no\.?|number))?\s*[:*xX•\d -]{0,32}\s+towards\s+([^\n]+)/gi,
  );
  if (cardPayee) return cardPayee;
  // ICICI card alerts label the actual merchant as "Info:" after the completed use.
  const cardInfo = firstMerchant(
    text,
    new RegExp(
      String.raw`\b(?:credit|debit)\s+card\s*[*xX•\d -]{0,32}\s+(?:has\s+been\s+|was\s+)?used\s+for\s+(?:a\s+transaction\s+of\s+)?${emailAmountLiteralPattern}[\s\S]{0,140}?\bInfo\s*:\s*([^\n]+)`,
      "gi",
    ),
  );
  if (cardInfo) return cardInfo;
  // HDFC UPI alerts put the actual merchant in brackets after a masked VPA.
  const vpaName = firstMerchant(
    text,
    /\b(?:to|towards)\s+VPA\s*:?\s*[^\s()\n]+[ \t]*\(([^)\n]+)\)/gi,
  );
  if (vpaName) return vpaName;
  const narration = firstMerchant(text, /\bUPI\/(?:DR|CR)\/[\d]+\/([^/\n]+)/gi);
  if (narration) return narration;
  const explicit = firstMerchant(
    text,
    /\b(?:(?:to|towards)\s+(?:VPA|merchant)|from\s+(?:the\s+)?merchant)\s*:?\s*([^\n]+)/gi,
  );
  if (explicit) return explicit;
  const vpa = firstMerchant(
    text,
    /(?:^|\n)\s*(?:VPA|UPI\s+ID)[ \t]*(?::|\n|\t)\s*([^\n]+)/gi,
  );
  if (vpa) return vpa;

  // Search the transaction clause, not the first "to/from" anywhere in the email.
  for (const match of text.matchAll(
    /\b(?:debited|credited|spent|paid|payment|purchase|transaction|refund(?:ed)?)\b/gi,
  )) {
    // Help instructions also mention "transactions". Require a nearby amount
    // before treating prose as a transaction clause.
    const context = text.slice(
      Math.max(0, match.index - 90),
      match.index + 180,
    );
    if (!new RegExp(emailAmountLiteralPattern, "i").test(context)) continue;
    const clause = text
      .slice(match.index, match.index + 400)
      .split(/[!?]|\.(?:\s|$)/)[0];
    const at = firstMerchant(clause, /\bat\s+([^\n]+)/gi);
    if (at) return at;
    const to = firstMerchant(
      clause,
      income ? /\bfrom\s+([^\n]+)/gi : /\bto\s+([^\n]+)/gi,
    );
    if (to) return to;
  }
  // "To:" / "From:" tables are supported, but never take an account label.
  const direction = income
    ? /(?:^|\n)\s*From\s*:\s*([^\n]+)/gi
    : /(?:^|\n)\s*To\s*:\s*([^\n]+)/gi;
  return firstMerchant(text, direction) ?? "Unknown recipient";
}
