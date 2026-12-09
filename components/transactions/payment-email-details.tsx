"use client";
import { ExternalLink, Mail } from "lucide-react";
import type { PaymentReceipt } from "@/types/payment-receipt";
import { originalEmailUrl } from "@/lib/email/receipt-link";
import { rejectionLabels } from "@/lib/email/payment-evidence";

export default function PaymentEmailDetails({
  receipt,
  reference,
  loading,
  error,
  onRetry,
}: {
  receipt?: PaymentReceipt;
  reference?: string;
  loading: boolean;
  error: string;
  onRetry: () => void;
}) {
  const url = receipt ? originalEmailUrl(receipt) : undefined;
  const contact = receipt?.contact;
  const contactLabel =
    contact?.direction === "from" ? "Received from" : "Paid to";
  const rows = [
    [contactLabel, contact?.name],
    ["UPI ID", contact?.upiId],
    ["Payment contact email", contact?.email],
    ["Reference / UTR", reference],
    [
      "Payment amount from email",
      receipt?.assessment?.status === "payment"
        ? `${receipt.assessment.currency || "INR"} ${receipt.assessment.amount}`
        : undefined,
    ],
    ["Card issuer", receipt?.cardIdentity?.issuer],
    ["Card type from email", receipt?.cardIdentity?.type],
    [
      "Card ending",
      receipt?.cardIdentity?.last4
        ? `•••• ${receipt.cardIdentity.last4}`
        : undefined,
    ],
    ["Card product", receipt?.cardIdentity?.product],
    [
      "Alert sender",
      [receipt?.senderName, receipt?.senderEmail].filter(Boolean).join(" · "),
    ],
    ["Received in", receipt?.inboxEmail],
    ["Email subject", receipt?.subject],
    [
      "Email received",
      receipt?.receivedAt
        ? new Date(receipt.receivedAt).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
            dateStyle: "medium",
            timeStyle: "short",
          }) + " IST"
        : undefined,
    ],
  ].filter(([, value]) => value);
  return (
    <section
      className="payment-email-details"
      aria-label="Payment email details"
    >
      <div className="payment-email-heading">
        <h3>
          <Mail size={15} /> Payment email details
        </h3>
        {url && (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-button"
          >
            Open original email <ExternalLink size={13} />
          </a>
        )}
      </div>
      {loading && <p role="status">Loading payment details…</p>}
      {receipt?.cardIdentity?.status === "ambiguous" && (
        <p className="payment-proof-warning" role="status">
          This email contains conflicting card details. It will not be
          automatically linked to a credit card.
        </p>
      )}
      {receipt?.cardIdentity?.status === "partial" && (
        <p className="source-note">
          Some card details were missing from the supported email format. Only
          details shown below were read.
        </p>
      )}
      {receipt?.cardIdentity?.status === "not-card" && (
        <p className="source-note">
          This email does not identify a funding card in a supported format.
        </p>
      )}
      {receipt?.cardIdentity?.status === "unverified" && (
        <p className="payment-proof-warning" role="status">
          This email could not be matched to the stored payment details. Its
          card details will not be used for automatic assignment.
        </p>
      )}
      {receipt?.assessment?.status === "excluded" && (
        <p className="payment-proof-warning" role="alert">
          {rejectionLabels[receipt.assessment.reason]}. Check the original email
          to verify whether a payment actually completed before confirming.
        </p>
      )}
      {error && (
        <p role="status">
          {error}{" "}
          <button type="button" className="text-button" onClick={onRetry}>
            Try again
          </button>
        </p>
      )}
      {rows.length > 0 && (
        <dl>
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {receipt && !contact?.upiId && !contact?.email && (
        <p>
          No UPI ID or payment contact email was found in a supported format.
        </p>
      )}
      {receipt && (
        <p>
          Details are shown as provided by the email. Masked IDs stay masked;
          the alert sender is not the payment recipient.
        </p>
      )}
    </section>
  );
}
