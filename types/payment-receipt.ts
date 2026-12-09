import type { PaymentAssessment } from "./email-assessment";
import type { EmailCardIdentity } from "./email-card";

export type PaymentContact = {
  direction: "to" | "from";
  name?: string;
  upiId?: string;
  email?: string;
};

export type PaymentReceipt = {
  assessment?: PaymentAssessment;
  contact: PaymentContact;
  senderName?: string;
  senderEmail?: string;
  inboxEmail?: string;
  subject?: string;
  receivedAt?: string;
  messageId?: string;
  threadId?: string;
  cardIdentity?: EmailCardIdentity;
};
