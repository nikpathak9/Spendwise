import type { EmailCardIdentity } from "../../types/email-card";

const banks: [string, RegExp, string[]][] = [
  ["HDFC", /\bHDFC(?:\s+Bank)?\b/i, ["hdfcbank.com", "hdfcbank.bank.in"]],
  ["ICICI", /\bICICI(?:\s+Bank)?\b/i, ["icicibank.com", "icici.bank.in"]],
  [
    "SBI",
    /\b(?:SBI|State Bank of India|SBI\s*Card)\b/i,
    ["sbi.co.in", "sbi.bank.in", "sbicard.com"],
  ],
  ["Axis", /\bAxis(?:\s+Bank)?\b/i, ["axisbank.com", "axis.bank.in"]],
  ["Kotak", /\bKotak(?:\s+Mahindra)?\b/i, ["kotak.com", "kotak.bank.in"]],
  [
    "IDFC FIRST",
    /\bIDFC(?:\s+FIRST)?\b/i,
    ["idfcfirstbank.com", "idfcfirst.bank.in"],
  ],
  ["IndusInd", /\bIndusInd\b/i, ["indusind.com", "indusind.bank.in"]],
  ["HSBC", /\bHSBC\b/i, ["hsbc.co.in"]],
];
export function normalizeCardIssuer(value: string): string {
  return (
    banks.find(([, pattern]) => pattern.test(value))?.[0] ||
    value.trim().toUpperCase()
  );
}

export function readEmailCard(
  subject: string,
  body: string,
  senderEmail = "",
): EmailCardIdentity {
  const text = `${subject}\n${body}`
    .replace(/\r/g, "")
    .split(
      /(?:^|\n)\s*(?:if\s+you\s+did\s+not|important\s+note|need\s+help|warm\s+regards|disclaimer|terms\s+(?:and|&)|security\s+tips)/i,
    )[0];
  const none: EmailCardIdentity = { version: 1, status: "not-card" };
  if (
    /\b(?:statement|payment\s+due|reminder|bill\s+(?:payment|paid)|repayment|payment\s+received)\b/i.test(
      subject,
    )
  )
    return none;
  if (
    !/\b(?:credit|debit)\s*card\b|\bcard\s*(?:ending|number|no\.?|[:*xX•])/i.test(
      text,
    )
  )
    return none;
  if (
    /\bUPI\b/i.test(subject) &&
    !/\b(?:using|via|through|on)\b[^\n.!?]{0,80}\b(?:credit|debit)\s*card\b|\b(?:credit|debit)\s*card\b[^\n.!?]{0,80}\bUPI\b/i.test(
      body,
    )
  )
    return none;
  // A card mentioned as the recipient of a bank transfer is not the funding card.
  if (
    /\b(?:to|towards)\s+(?:your\s+)?(?:[A-Za-z]+\s+){0,3}credit\s*card\b/i.test(
      text,
    ) &&
    !/\b(?:refund|reversal|using|used)\b/i.test(text)
  )
    return none;
  const types = new Set(
    [...text.matchAll(/\b(credit|debit)\s*card\b/gi)].map((match) =>
      match[1].toLowerCase(),
    ),
  );
  const endings = new Set(
    [
      ...text.matchAll(
        /\bcard\s*(?:(?:no\.?|number|ending(?:\s+(?:in|with))?|(?:last|final)\s+(?:four|4)\s+digits)\s*)?[:.#-]?\s*[*xX•\s-]{0,32}(\d{4})(?!\d)/gi,
      ),
    ].map((match) => match[1]),
  );
  const cardContexts = [...text.matchAll(/\b(?:credit|debit)\s*card\b/gi)].map(
    (match) =>
      text.slice(Math.max(0, match.index - 55), match.index + match[0].length),
  );
  const issuers = new Set(
    banks
      .filter(([, pattern]) =>
        cardContexts.some((context) => pattern.test(context)),
      )
      .map(([name]) => name),
  );
  const domain = senderEmail.toLowerCase().split("@")[1] || "";
  const fromIssuer = banks.find(([, , domains]) =>
    domains.some(
      (candidate) => domain === candidate || domain.endsWith(`.${candidate}`),
    ),
  )?.[0];
  if (fromIssuer) issuers.add(fromIssuer);
  const product = text.match(
    /\b(Rubyx|Diners(?:\s+(?:Club|Black|Privilege))?|Dinners)\b/i,
  )?.[1];
  if (types.size > 1 || endings.size > 1 || issuers.size > 1)
    return { version: 1, status: "ambiguous" };
  const type = [...types][0] as "credit" | "debit" | undefined;
  const issuer = [...issuers][0],
    last4 = [...endings][0];
  return {
    version: 1,
    status: type && issuer && last4 ? "identified" : "partial",
    ...(type ? { type } : {}),
    ...(issuer ? { issuer } : {}),
    ...(last4 ? { last4 } : {}),
    ...(product ? { product } : {}),
    method: /\bUPI\b/i.test(subject) ? "UPI" : "Card",
  };
}
