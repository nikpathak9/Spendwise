import type { CardType } from "./payment-source";

export type EmailCardIdentity = {
  version: 1;
  status: "identified" | "partial" | "ambiguous" | "not-card" | "unverified";
  issuer?: string;
  last4?: string;
  type?: CardType;
  product?: string;
  method?: "Card" | "UPI";
};
