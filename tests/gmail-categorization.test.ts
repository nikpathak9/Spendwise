import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestCategory, type Transaction } from "../lib/domain";
import { parsePaymentEmail } from "../lib/parser";
import { htmlToText, paymentEmailText } from "../lib/email/message-text";
import { repairGmailCategory } from "../lib/expenses/gmail-repair";

const parse = (text: string) =>
  parsePaymentEmail(text, "2026-12-08", "test").transaction;

test("card alerts use the actual merchant, not the card or footer", () => {
  const transaction = parse(
    "You have spent INR 149.00 using your HDFC Bank Debit Card ending 1234 at YOUTUBE on 08 Dec. We are here to support you in every step of the way.",
  );
  assert.equal(transaction?.merchant, "YOUTUBE");
  assert.equal(transaction?.category, "Subscriptions");
  assert.equal(
    parse(
      "You have spent Rs. 149.00 using your Debit Card ending 1234 at YOUTUBE on 08 Dec.",
    )?.merchant,
    "YOUTUBE",
  );
});

test("line-wrapped payment clauses and HTML block breaks retain the merchant", () => {
  const transaction = parse(
    "You have spent\nRs. 149.00\nusing your Debit Card ending 1234\nat\nYOUTUBE\non 08 Dec.",
  );
  assert.equal(transaction?.merchant, "YOUTUBE");
  assert.equal(transaction?.category, "Subscriptions");
});

test("UPI alerts support dotted VPAs, digits, and labelled merchant names", () => {
  for (const [text, merchant, category] of [
    [
      "INR 250.00 debited from A/c XX1234 to VPA blinkit.payu@ybl on 08 Dec. We are here to support you in every step.",
      "blinkit.payu@ybl",
      "Groceries",
    ],
    [
      "INR 350 debited from A/c XX1234 to 1mg@paytm on 08 Dec via UPI.",
      "1mg@paytm",
      "Healthcare",
    ],
    [
      "Payment of INR 500 completed.\nMerchant Name:\nBundl Technologies Private Limited\nUPI Ref 123456789012",
      "Bundl Technologies Private Limited",
      "Food & dining",
    ],
    [
      "INR 125 debited from Account XX1234.\nPayee: 1234567890@ybl\nWe are here to support you in every step.",
      "1234567890@ybl",
      "Uncategorized",
    ],
  ]) {
    const transaction = parse(text);
    assert.equal(transaction?.merchant, merchant);
    assert.equal(transaction?.category, category);
  }
});

test("refund alerts extract the refund merchant rather than your card", () => {
  const transaction = parse(
    "Refund of INR 441 credited to your Credit Card from the merchant Myntra on 08 Dec.",
  );
  assert.equal(transaction?.merchant, "Myntra");
  assert.equal(transaction?.category, "Shopping");
  assert.equal(transaction?.kind, "refund");
  assert.equal(
    parse(
      "Refund credited from the merchant\nDear Customer,\nINR 441 credited to your Credit Card from the merchant Myntra on 08 Dec.",
    )?.merchant,
    "Myntra",
  );
});

test("HDFC UPI alerts use the shop name after the masked VPA", () => {
  const transaction = parse(
    "You have done a UPI txn. Check details!\nDear Customer,\nGreetings from HDFC Bank!\nRs.202.00 is debited from your account ending 1234 towards VPA *****123@hdfcbank (Swiggy Ltd) on 08-12-26.\nUPI transaction reference no.: 123456789012.\nWe are here to support you in every step of the way.",
  );
  assert.equal(transaction?.merchant, "Swiggy Ltd");
  assert.equal(transaction?.category, "Food & dining");
  assert.equal(transaction?.reference, "123456789012");
  assert.equal(transaction?.amount, 20200);
  assert.equal(
    parse(
      "Rs.100 is debited from your account ending 1234 towards VPA *****123@ybl (Amit Kumar) on 08-12-26.",
    )?.category,
    "Uncategorized",
  );
});

test("completed HDFC refund alerts use From Merchant instead of the subject or greeting", () => {
  const transaction = parse(
    "A refund was credited to your Credit Card from the merchant\nDear Customer,\nGreetings from HDFC Bank!\nA transaction reversal of Rs. 441.00 has been credited to your HDFC Bank Credit Card ending 1234\nFrom Merchant: MYNTRA DESIGNS PVT LTD\nDate Time: 07 Dec, 2026 at 10:47:37\nYour statement now reflects the refund.",
  );
  assert.equal(transaction?.merchant, "MYNTRA DESIGNS PVT LTD");
  assert.equal(transaction?.category, "Shopping");
  assert.equal(transaction?.kind, "refund");
});

test("email support links and ticket calls to action are not merchants", () => {
  for (const footer of [
    "We are here to support you in every step of the way.",
    "Click here to book a new ticket.",
    "Paid to your HDFC Bank account.",
  ]) {
    assert.equal(
      parse(`INR 202 debited from account XX1234. ${footer}`)?.merchant,
      "Unknown recipient",
    );
  }
});

test("transaction help instructions do not supply a merchant", () => {
  for (const help of [
    "If this transaction was not done by you, go to the 'Cards' tab.",
    "For your booking transaction, you can request to re-send confirmations or make a request to cancel your booking.",
  ]) {
    assert.equal(
      parse(`INR 100 debited from account XX1234.\n${help}`)?.merchant,
      "Unknown recipient",
    );
  }
});

test("HTML receipt tables keep merchant field boundaries and decode entities", () => {
  const html =
    "<style>.cafe {color:red}</style><div>INR 299 paid successfully.</div><table><tr><td>Merchant Name</td><td>Third Wave Coffee</td></tr><tr><td>Reference</td><td>123456789012</td></tr></table><p>Help &amp; support</p>";
  const text = htmlToText(html);
  assert.ok(!text.includes("color:red"));
  assert.match(text, /Help & support/);
  assert.equal(parse(text)?.merchant, "Third Wave Coffee");
  assert.equal(parse(text)?.category, "Food & dining");
  assert.equal(htmlToText("&#8377;&nbsp;5 &#x26; 6"), "₹ 5 & 6");
});

test("MIME alternative uses plain text and ignores attachments", () => {
  const encode = (s: string) => Buffer.from(s).toString("base64url");
  const text = paymentEmailText({
    parts: [
      {
        mimeType: "text/plain",
        body: { data: encode("INR 100 paid to Blinkit on 8 Dec.") },
      },
      {
        mimeType: "text/html",
        body: { data: encode("<p>INR 100 paid to Blinkit on 8 Dec.</p>") },
      },
      {
        mimeType: "application/pdf",
        body: { data: encode("unrelated attachment") },
      },
    ],
  });
  assert.equal(text, "INR 100 paid to Blinkit on 8 Dec.");
});

test("merchant aliases cover supported spending categories without matching substrings or payment networks", () => {
  for (const [merchant, expected] of [
    ["KIRANAKART TECHNOLOGIES PVT LTD", "Groceries"],
    ["BLINK COMMERCE PRIVATE LIMITED", "Groceries"],
    ["ZOMATO@HDFCBANK", "Food & dining"],
    ["Namma Yatri", "Transport"],
    ["IRCTC", "Travel"],
    ["Coursera", "Education"],
    ["BookMyShow", "Entertainment"],
    ["Apollo Pharmacy", "Healthcare"],
    ["Airtel Broadband", "Bills & utilities"],
    ["Unknown Person", "Uncategorized"],
    ["Chocolate shop", "Uncategorized"],
    ["Freshdesk", "Uncategorized"],
    ["Amazon Pay", "Uncategorized"],
    ["PhonePe", "Uncategorized"],
  ])
    assert.equal(suggestCategory(merchant), expected, merchant);
});

test("normalized saved merchant rules win during parsing", () => {
  const transaction = parsePaymentEmail(
    "INR 100 paid to BIGBASKET on 8 Dec.",
    "2026-12-08",
    "test",
    [{ merchant: " BigBasket ", category: "Office supplies" }],
  ).transaction;
  assert.equal(transaction?.category, "Office supplies");
  assert.equal(
    suggestCategory("STORE-NAME", [
      { merchant: "store name", category: "Groceries" },
    ]),
    "Groceries",
  );
});

const existing: Transaction = {
  id: "existing",
  amount: 20200,
  date: "2026-12-06",
  merchant: "support you in every step of the way",
  category: "Uncategorized",
  kind: "expense",
  method: "UPI",
  account: "Account •• 1234",
  source: "Gmail",
  review: true,
  reference: "123456789012",
  messageId: "message",
  connectionId: "connection",
};
const parsed: Transaction = {
  ...existing,
  merchant: "Blinkit",
  category: "Groceries",
  amount: 999,
  date: "2026-12-08",
};

test("category repair preserves payment details and keeps review required", () => {
  assert.deepEqual(repairGmailCategory(existing, parsed, []), {
    ...existing,
    merchant: "Blinkit",
    category: "Groceries",
  });
});

test("category repair never overwrites confirmed, assigned, or non-Gmail entries", () => {
  for (const transaction of [
    { ...existing, review: false },
    { ...existing, category: "Policy" },
    { ...existing, source: "Manual" as const },
    { ...existing, messageId: undefined },
  ])
    assert.equal(repairGmailCategory(transaction, parsed, []), null);
  assert.equal(repairGmailCategory(existing, null, []), null);
});

test("category repair respects saved custom categories and leaves ambiguous recipients unknown", () => {
  assert.equal(
    repairGmailCategory(existing, parsed, [
      { merchant: "blinkit", category: "Office supplies" },
    ])?.category,
    "Office supplies",
  );
  assert.equal(
    repairGmailCategory(existing, { ...parsed, merchant: "Amit Kumar" }, [])
      ?.category,
    "Uncategorized",
  );
});

test("repair clears old footer labels but retains legitimate unknown names", () => {
  const unknown = {
    ...parsed,
    merchant: "Unknown recipient",
    category: "Uncategorized",
  };
  assert.equal(
    repairGmailCategory(existing, unknown, [])?.merchant,
    "Unknown recipient",
  );
  assert.equal(
    repairGmailCategory({ ...existing, merchant: "the 'C" }, unknown, [])
      ?.merchant,
    "Unknown recipient",
  );
  assert.equal(
    repairGmailCategory({ ...existing, merchant: "Amit Kumar" }, unknown, []),
    null,
  );
});
