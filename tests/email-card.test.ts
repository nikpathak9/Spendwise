import { test } from "node:test";
import assert from "node:assert/strict";
import { readEmailCard } from "../lib/email/card-identity";
import { receiptFromMessage } from "../lib/email/receipt";
import { assessPaymentEmail } from "../lib/email/payment-evidence";
import { parsePaymentEmail } from "../lib/parser";
import { enrichCardReceipt } from "../lib/expenses/card-enrichment";
import { paymentChannel } from "../lib/expenses/payment-sources";
import {
  previewAccounts,
  accountForTransaction,
} from "../lib/expenses/account-preview";
import type { Transaction } from "../lib/domain";
import type { FinancialAccount } from "../types/account-preview";
import type { PaymentReceipt } from "../types/payment-receipt";

const creditBody =
  "Dear Customer, INR 1,422.00 was spent using your HDFC Bank Credit Card ending 4328 at MYNTRA.\nIf you did not make this transaction contact us about credit or debit cards.";
const base: Transaction = {
  id: "payment",
  amount: 142200,
  merchant: "Myntra",
  date: "2026-12-08",
  account: "Unidentified account",
  method: "Card",
  kind: "expense",
  category: "Shopping",
  source: "Gmail",
  review: false,
  messageId: "message",
  connectionId: "inbox",
};
const diners: FinancialAccount = {
  id: "diners",
  kind: "credit",
  name: "Diners",
  bank: "HDFC",
  last4: "4328",
  bindings: [],
};
const rubyx: FinancialAccount = {
  id: "rubyx",
  kind: "credit",
  name: "ICICI Rubyx",
  bank: "ICICI",
  last4: "",
  bindings: [],
};
const receipt: PaymentReceipt = {
  contact: { direction: "to" },
  assessment: { status: "payment", amount: "1422.00", kind: "expense" },
  cardIdentity: readEmailCard(
    "Card transaction",
    creditBody,
    "alerts@hdfcbank.bank.in",
  ),
};

test("HDFC card receipts identify bank, type and last four while ignoring security footers", () => {
  assert.deepEqual(receipt.cardIdentity, {
    version: 1,
    status: "identified",
    issuer: "HDFC",
    last4: "4328",
    type: "credit",
    method: "Card",
  });
});
test("ICICI Rubyx and SBI/HDFC debit card formats retain their own identity", () => {
  const icici = readEmailCard(
    "Transaction alert",
    "Your ICICI Bank Rubyx Credit Card no. XX5678 was used for INR 500 at STORE.",
    "alerts@icicibank.com",
  );
  assert.equal(icici.issuer, "ICICI");
  assert.equal(icici.last4, "5678");
  assert.equal(icici.product, "Rubyx");
  assert.equal(icici.type, "credit");
  const sbi = readEmailCard(
    "Debit Card transaction",
    "INR 500 spent on your SBI Debit Card ending in XXXX1234.",
    "alerts@sbi.co.in",
  );
  assert.equal(sbi.status, "identified");
  assert.equal(sbi.type, "debit");
  assert.equal(sbi.last4, "1234");
});
test("card table labels and masks are supported without capturing a full card number", () => {
  const result = readEmailCard(
    "A payment was made using your Credit Card",
    "Transaction amount INR 100\nCard number\nXXXX XXXX XXXX 4328\nMerchant MYNTRA",
    "alerts@hdfcbank.com",
  );
  assert.equal(result.last4, "4328");
  assert.equal(result.status, "identified");
  assert.equal(
    readEmailCard(
      "Credit Card transaction",
      "Card number 1234567812345678",
      "alerts@icicibank.com",
    ).last4,
    undefined,
  );
});
test("multiple cards, conflicting card types and issuer conflicts require review", () => {
  for (const result of [
    readEmailCard(
      "Card transactions",
      "HDFC Credit Card ending 4328 and HDFC Credit Card ending 1111 used.",
      "alerts@hdfcbank.com",
    ),
    readEmailCard(
      "Card transaction",
      "HDFC Credit Card ending 4328 and Debit Card ending 4328.",
      "alerts@hdfcbank.com",
    ),
    readEmailCard(
      "Card transaction",
      "Your ICICI Credit Card ending 4328 was used.",
      "alerts@hdfcbank.com",
    ),
  ])
    assert.equal(result.status, "ambiguous");
});
test("missing issuer or digits remains partial and a spoof-like sender domain supplies no issuer", () => {
  assert.equal(
    readEmailCard(
      "Credit Card transaction",
      "INR 100 spent using your Credit Card.",
      "alerts@example.com",
    ).status,
    "partial",
  );
  const result = readEmailCard(
    "Credit Card transaction",
    "INR 100 spent using your Credit Card ending 4328.",
    "alerts@hdfcbank.com.example.net",
  );
  assert.equal(result.issuer, undefined);
  assert.equal(result.status, "partial");
});
test("UPI footers, card bill repayments, reminders and statements are not funding-card evidence", () => {
  const cases = [
    readEmailCard(
      "UPI transaction",
      "INR 378 debited from account 3841 to VPA shop@ybl.\nGet a Credit Card ending 4328.",
      "alerts@hdfcbank.com",
    ),
    readEmailCard(
      "Card bill payment received",
      "INR 500 paid towards your HDFC Credit Card ending 4328.",
      "alerts@hdfcbank.com",
    ),
    readEmailCard(
      "Credit Card statement",
      "Card ending 4328, balance INR 500.",
      "alerts@hdfcbank.com",
    ),
    readEmailCard(
      "Credit Card reminder",
      "Your Card ending 4328 bill is due.",
      "alerts@hdfcbank.com",
    ),
  ];
  cases.forEach((result) => assert.equal(result.status, "not-card"));
});
test("credit-card UPI alerts retain their rail while matching the credit funding identity", () => {
  const result = readEmailCard(
    "UPI transaction on Credit Card",
    "INR 100 paid using your HDFC Credit Card ending 4328 via UPI.",
    "alerts@hdfcbank.com",
  );
  assert.equal(result.status, "identified");
  assert.equal(result.method, "UPI");
});
test("fresh receipt card evidence takes precedence over stale source classifications", () => {
  const debit = readEmailCard(
    "Debit Card transaction",
    "INR 1422 spent using your HDFC Debit Card ending 8324.",
    "alerts@hdfcbank.com",
  );
  assert.equal(
    paymentChannel(
      {
        ...base,
        cardType: "credit",
        receipt: { ...receipt, cardIdentity: debit },
      },
      [{ key: "Card:unknown:payment", label: "Old guess", cardType: "credit" }],
    ),
    "Debit card",
  );
});
test("existing payments gain card metadata without changing financial fields or confirmations", () => {
  const changed = enrichCardReceipt(base, receipt)!;
  for (const field of [
    "amount",
    "kind",
    "date",
    "merchant",
    "category",
    "account",
    "method",
    "review",
    "reference",
    "messageId",
    "connectionId",
  ] as const)
    assert.deepEqual(changed[field], base[field]);
  assert.equal(changed.receipt?.cardIdentity?.last4, "4328");
  assert.equal(
    enrichCardReceipt({ ...base, amount: 99999 }, receipt)?.receipt
      ?.cardIdentity?.status,
    "unverified",
  );
  assert.equal(
    enrichCardReceipt(base, {
      ...receipt,
      assessment: { status: "excluded", reason: "promotion" },
    })?.receipt?.cardIdentity?.status,
    "unverified",
  );
});
test("registered cards match issuer and ending, and a sole unambiguous issuer can supply missing digits", () => {
  const hdfc = { ...base, receipt };
  const icici = {
    ...base,
    id: "icici",
    receipt: {
      ...receipt,
      cardIdentity: readEmailCard(
        "Credit Card transaction",
        "Your ICICI Credit Card ending 5678 was used for INR 1422 at STORE.",
        "alerts@icicibank.com",
      ),
    },
  };
  const accounts = previewAccounts([hdfc, icici], [], [diners, rubyx]);
  assert.equal(
    accounts.filter((account) => account.kind === "credit").length,
    2,
  );
  assert.equal(accountForTransaction(hdfc, accounts, [])?.id, "diners");
  assert.equal(accountForTransaction(icici, accounts, [])?.id, "rubyx");
  assert.equal(
    accounts.find((account) => account.id === "rubyx")?.last4,
    "5678",
  );
  assert.equal(rubyx.last4, "");
});
test("multiple possible cards or conflicting endings are never resolved by bank alone", () => {
  const first = { ...base, receipt };
  const second = {
    ...base,
    id: "other",
    account: "Other source",
    receipt: {
      ...receipt,
      cardIdentity: { ...receipt.cardIdentity!, last4: "1111" },
    },
  };
  const blank = { ...diners, last4: "" };
  const accounts = previewAccounts([first, second], [], [blank]);
  assert.equal(accounts.find((account) => account.id === blank.id)?.last4, "");
  assert.equal(accountForTransaction(first, accounts, []), undefined);
  const duplicates = previewAccounts(
    [first],
    [],
    [diners, { ...diners, id: "second-profile" }],
  );
  assert.equal(accountForTransaction(first, duplicates, []), undefined);
});
test("receipt metadata prevents a debit-card alert remaining linked to a credit-card profile", () => {
  const debit = {
    ...base,
    receipt: {
      ...receipt,
      cardIdentity: readEmailCard(
        "Debit Card transaction",
        "HDFC Debit Card ending 8324 used for INR 1422.",
        "alerts@hdfcbank.com",
      ),
    },
  };
  const wronglyLinked = {
    ...diners,
    bindings: [JSON.stringify(["Card:unknown:payment", "Card"])],
  };
  assert.equal(
    accountForTransaction(
      debit,
      previewAccounts([debit], [], [wronglyLinked]),
      [],
    ),
    undefined,
  );
});
test("reading receipts stores structured fields without returning the original body", () => {
  const result = receiptFromMessage(
    {
      id: "message",
      payload: {
        mimeType: "text/plain",
        body: { data: Buffer.from(creditBody).toString("base64url") },
        headers: [
          { name: "Subject", value: "Credit Card transaction" },
          { name: "From", value: "HDFC Bank <alerts@hdfcbank.bank.in>" },
        ],
      },
    },
    "owner@example.com",
    "expense",
  );
  assert.equal(result.cardIdentity?.status, "identified");
  assert.equal(JSON.stringify(result).includes("Dear Customer"), false);
});

test("polite bank introductions do not turn completed debits into hypothetical payments", () => {
  const intro =
    "A payment was made using your Credit Card\nWe would like to inform you that ";
  assert.equal(
    assessPaymentEmail(
      `${intro}Rs. 500.00 has been debited from your HDFC Credit Card ending 4328.`,
    ).status,
    "payment",
  );
  assert.equal(
    assessPaymentEmail(
      `${intro}Rs. 500.00 will be debited from your HDFC Credit Card ending 4328.`,
    ).status,
    "excluded",
  );
  assert.equal(
    assessPaymentEmail(
      `Transaction alert\nYou would have INR 500 debited if you pay.`,
    ).status,
    "excluded",
  );
});

test("a partial debit alert cannot displace a separately verified credit identity", () => {
  const first = { ...base, account: "Account •• 4328", receipt };
  const second: Transaction = {
    ...first,
    id: "partial",
    receipt: {
      ...receipt,
      cardIdentity: { version: 1, status: "partial", type: "debit" },
    },
  };
  const accounts = previewAccounts(
    [first, second],
    [],
    [
      {
        ...diners,
        bindings: [JSON.stringify(["Card:account:account •• 4328", "Card"])],
      },
    ],
  );
  assert.equal(accountForTransaction(first, accounts, [])?.id, "diners");
  assert.equal(accountForTransaction(second, accounts, []), undefined);
});

test("a merchant receipt without funding-card evidence cannot sustain a legacy credit-card assignment", () => {
  const merchantReceipt: Transaction = {
    ...base,
    cardType: "credit",
    receipt: { ...receipt, cardIdentity: { version: 1, status: "not-card" } },
  };
  const linked = {
    ...rubyx,
    bindings: [JSON.stringify(["Card:unknown:payment", "Card"])],
  };
  assert.equal(paymentChannel(merchantReceipt), "Card type unknown");
  assert.equal(
    accountForTransaction(
      merchantReceipt,
      previewAccounts([merchantReceipt], [], [linked]),
      [],
    ),
    undefined,
  );
});

test("unverified card enrichment preserves payments and removes unsupported credit assignments", () => {
  const original = { ...base, cardType: "credit" as const };
  const changed = enrichCardReceipt(original, {
    ...receipt,
    assessment: { status: "payment", amount: "999", kind: "expense" },
  })!;
  assert.equal(changed.amount, original.amount);
  assert.equal(changed.review, original.review);
  assert.equal(changed.category, original.category);
  assert.equal(changed.receipt?.cardIdentity?.status, "unverified");
  assert.equal(paymentChannel(changed), "Card type unknown");
  assert.equal(
    accountForTransaction(
      changed,
      previewAccounts(
        [changed],
        [],
        [
          {
            ...diners,
            bindings: [JSON.stringify(["Card:unknown:payment", "Card"])],
          },
        ],
      ),
      [],
    ),
    undefined,
  );
});

test("an unverified refund sharing an old card label does not displace verified purchases", () => {
  const purchase = { ...base, account: "Account •• 4328", receipt };
  const refund: Transaction = {
    ...purchase,
    id: "refund",
    kind: "refund",
    receipt: { ...receipt, cardIdentity: { version: 1, status: "unverified" } },
  };
  const accounts = previewAccounts([purchase, refund], [], [diners]);
  assert.equal(accountForTransaction(purchase, accounts, [])?.id, "diners");
  assert.equal(accountForTransaction(refund, accounts, []), undefined);
});

test("ICICI masked-card alerts read the transaction and Info merchant without using credit limits", () => {
  const subject = "Transaction alert for your ICICI Bank Credit Card";
  const body =
    "Dear Customer, Your ICICI Bank Credit Card XX1234 has been used for a transaction of INR 987.65 on Dec 06, 2026 at 07:08:30. Info: AGODA.COM TEST. The Available Credit Limit on your card is INR 30,000.00 and Total Credit Limit is INR 60,000.00.";
  const parsed = parsePaymentEmail(
    `${subject}\n${body}`,
    "2026-12-06",
    "icici",
  );
  assert.equal(parsed.transaction?.amount, 98765);
  assert.equal(parsed.transaction?.merchant, "AGODA.COM TEST");
  assert.equal(parsed.transaction?.account, "Account •• 1234");
  assert.equal(parsed.transaction?.method, "Card");
  assert.equal(parsed.transaction?.cardType, "credit");
  assert.equal(
    readEmailCard(subject, body, "credit_cards@icici.bank.in").issuer,
    "ICICI",
  );
});

test("foreign-currency card use never imports an available INR credit limit as spending", () => {
  const text =
    "Transaction alert for your ICICI Bank Credit Card\nYour ICICI Bank Credit Card XX1234 has been used for a transaction of USD 50.25 on Dec 06, 2026 at 11:05:26. Info: TEST* MERCHANT. The Available Credit Limit on your card is INR 32,230.89 and Total Credit Limit is INR 60,000.00.";
  const parsed = parsePaymentEmail(text, "2026-12-06", "foreign");
  assert.equal(parsed.transaction?.amount, 5025);
  assert.equal(parsed.transaction?.currency, "USD");
  assert.equal(parsed.transaction?.method, "Card");
  assert.equal(parsed.transaction?.cardType, "credit");
  assert.equal(parsed.transaction?.merchant, "TEST* MERCHANT");
});
