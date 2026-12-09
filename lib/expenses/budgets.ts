import type { Budget } from "../domain";
export function changeBudget(
  budgets: Budget[],
  category: string,
  limit: number,
  original?: Budget,
): Budget[] {
  category = category.trim();
  if (
    !category ||
    category.length > 80 ||
    !Number.isSafeInteger(limit) ||
    limit <= 0 ||
    limit > 10000000000
  )
    throw new Error("Choose a category and a positive INR monthly limit.");
  if (
    original &&
    !budgets.some(
      (budget) =>
        budget.category === original.category &&
        budget.limit === original.limit,
    )
  )
    throw new Error(
      "This budget changed. Close the editor and reload before editing again.",
    );
  if (
    original &&
    original.category !== category &&
    budgets.some((budget) => budget.category === category)
  )
    throw new Error(
      "That category already has a budget. Edit its existing limit.",
    );
  return [
    ...budgets.filter(
      (budget) =>
        budget.category !== category && budget.category !== original?.category,
    ),
    { category, limit },
  ];
}
export function removeBudget(budgets: Budget[], original: Budget): Budget[] {
  if (
    !budgets.some(
      (budget) =>
        budget.category === original.category &&
        budget.limit === original.limit,
    )
  )
    throw new Error("This budget changed. Reload before removing it.");
  return budgets.filter((budget) => budget.category !== original.category);
}
