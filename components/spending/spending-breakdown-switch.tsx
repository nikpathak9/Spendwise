"use client";
import { LayoutGrid, Store } from "lucide-react";
export default function SpendingBreakdownSwitch({
  view,
  onChange,
}: {
  view: "categories" | "merchants";
  onChange: (view: "categories" | "merchants") => void;
}) {
  return (
    <div
      className="spending-breakdown-switch"
      role="group"
      aria-label="Spending breakdown"
    >
      <button
        aria-pressed={view === "categories"}
        onClick={() => onChange("categories")}
      >
        <LayoutGrid size={15} aria-hidden="true" />
        Categories
      </button>
      <button
        aria-pressed={view === "merchants"}
        onClick={() => onChange("merchants")}
      >
        <Store size={15} aria-hidden="true" />
        Merchants
      </button>
    </div>
  );
}
