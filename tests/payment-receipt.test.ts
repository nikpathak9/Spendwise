import { test } from "node:test";
import assert from "node:assert/strict";
import { extractPaymentContact } from "../lib/email/payment-contact";
import { receiptFromMessage } from "../lib/email/receipt";
import { originalEmailUrl } from "../lib/email/receipt-link";
import { transactionFromForm } from "../lib/expenses/transaction-form";
import { filterTransactions } from "../lib/expenses/selectors";
import type { Transaction } from "../lib/domain";

test("HDFC alerts retain the recipient's name and exact masked VPA", () => {
  assert.deepEqual(
    extractPaymentContact(
      "Rs.202.00 is debited from your account ending 1234 towards VPA *****123@hdfcbank (Swiggy Ltd) on 08-12-26.",
      "to",
    ),
    {
      direction: "to",
      name: "Swiggy Ltd",
      upiId: "*****123@hdfcbank",
    },
  );
});

test("payment contact emails come from explicit payment fields, not bank support addresses", () => {
  const text =
    "INR 100 paid successfully.\nPayee: Example Store\nPayee email: receipts@example.com\nFor help email support@bank.example";
  const contact = extractPaymentContact(text, "to");
  assert.equal(contact.name, "Example Store");
  assert.equal(contact.email, "receipts@example.com");
  assert.equal(
    extractPaymentContact(
      "INR 100 paid successfully.\nFor help email support@bank.example",
      "to",
    ).email,
    undefined,
  );
});

test("UPI IDs resembling email addresses remain UPI IDs when labelled", () => {
  const contact = extractPaymentContact(
    "INR 100 paid to VPA store@bank.example on 8 Dec.",
    "to",
  );
  assert.equal(contact.upiId, "store@bank.example");
  assert.equal(contact.email, undefined);
  assert.equal(
    extractPaymentContact("INR 100 paid to example@upi.", "to").upiId,
    "example@upi",
  );
});

test("incoming payments use the payer's contact rather than the beneficiary's", () => {
  const contact = extractPaymentContact(
    "INR 100 credited from VPA amit@ybl on 8 Dec.\nBeneficiary UPI ID: me@okbank\nPayer UPI ID: amit@ybl",
    "from",
  );
  assert.equal(contact.upiId, "amit@ybl");
  assert.equal(contact.direction, "from");
});

test("source email headers stay separate from payment recipient data", () => {
  const receipt = receiptFromMessage(
    {
      id: "19b12345abcd6789",
      threadId: "19b00000abcd6789",
      internalDate: "1796700000000",
      payload: {
        mimeType: "text/plain",
        body: {
          data: Buffer.from(
            "INR 100 debited towards VPA *****123@ybl (Example Store) on 8 Dec. Support: help@bank.example",
          ).toString("base64url"),
        },
        headers: [
          { name: "From", value: '"Bank Alerts" <alerts@bank.example>' },
          { name: "To", value: "my.inbox@example.com" },
          { name: "Subject", value: "Payment alert" },
        ],
      },
    },
    "my.inbox@example.com",
    "expense",
  );
  assert.equal(receipt.contact.name, "Example Store");
  assert.equal(receipt.contact.upiId, "*****123@ybl");
  assert.equal(receipt.contact.email, undefined);
  assert.equal(receipt.senderName, "Bank Alerts");
  assert.equal(receipt.senderEmail, "alerts@bank.example");
  assert.equal(receipt.inboxEmail, "my.inbox@example.com");
  assert.equal(receipt.subject, "Payment alert");
  assert.equal(receipt.receivedAt, new Date(1796700000000).toISOString());
  assert.ok(!("body" in receipt));
  const url = new URL(originalEmailUrl(receipt)!);
  assert.equal(url.origin, "https://mail.google.com");
  assert.equal(url.searchParams.get("authuser"), "my.inbox@example.com");
  assert.equal(url.hash, "#all/19b00000abcd6789");
});

test("missing receipt fields remain absent and source links reject invalid message IDs", () => {
  const receipt = receiptFromMessage(
    { internalDate: "invalid" },
    "inbox@example.com",
    "expense",
  );
  assert.equal(receipt.receivedAt, undefined);
  assert.equal(receipt.senderEmail, undefined);
  assert.equal(receipt.contact.email, undefined);
  assert.equal(originalEmailUrl(receipt), undefined);
  assert.equal(
    originalEmailUrl({ ...receipt, messageId: "javascript:alert(1)" }),
    undefined,
  );
});

test("confirming a transaction preserves loaded payment evidence and search can find its UPI ID", () => {
  const transaction: Transaction = {
    id: "old",
    merchant: "Example Store",
    amount: 10000,
    date: "2026-01-01",
    category: "Groceries",
    account: "Account •• 1234",
    method: "UPI",
    kind: "expense",
    source: "Gmail",
    review: true,
    receipt: {
      contact: {
        direction: "to",
        upiId: "store@okbank",
        email: "receipts@example.com",
      },
      senderEmail: "alerts@bank.example",
    },
  };
  const form = new FormData();
  for (const [name, value] of Object.entries({
    amount: "100",
    merchant: "Example Store",
    date: "2026-01-01",
    method: "UPI",
    kind: "expense",
    account: "Account •• 1234",
  }))
    form.set(name, value);
  const saved = transactionFromForm(form, transaction, "Groceries");
  assert.deepEqual(saved.receipt, transaction.receipt);
  assert.equal(saved.review, false);
  for (const query of ["store@okbank", "receipts@example.com"])
    assert.equal(
      filterTransactions([transaction], {
        month: "2026-01",
        query,
        category: "All categories",
        method: "All methods",
        reviewOnly: true,
      }).length,
      1,
    );
});
