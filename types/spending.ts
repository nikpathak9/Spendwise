import type { Currency } from "./currency";
import type { CategorySpending, MerchantSpending } from "./workspace";

export type SpendingCategory = CategorySpending & { share: number };
export type SpendingSummary = {
  currency: Currency;
  spending: number;
  refunds: number;
  count: number;
  reviewCount: number;
  categories: SpendingCategory[];
  merchants: MerchantSpending[];
};
