export type CardType = "debit" | "credit";
export type PaymentChannel =
  | "UPI"
  | "Debit card"
  | "Credit card"
  | "Card type unknown"
  | "Bank transfer"
  | "Cash";
export type PaymentSourceRule = {
  key: string;
  label: string;
  cardType?: CardType;
};
export type PaymentSourceSummary = {
  key: string;
  name: string;
  account: string;
  method: "UPI" | "Card" | "Bank transfer" | "Cash";
  channel: PaymentChannel;
  value: number;
  count: number;
};
export type PaymentChannelSummary = {
  name: PaymentChannel;
  value: number;
  count: number;
};
export type PaymentSourceSelection = {
  key: string;
  name: string;
  channel: PaymentChannel;
};
