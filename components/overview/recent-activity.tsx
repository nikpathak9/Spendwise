"use client";
import { ChevronRight, ReceiptText } from "lucide-react";
import type { Transaction } from "@/lib/domain";
import { currencyMoney, currencyOf } from "@/lib/currency";
import { merchantIdentity } from "@/lib/expenses/merchant-summary";
import { displayDate } from "@/lib/dates";
import CategoryIcon from "@/components/ui/category-icon";

export default function RecentActivity({
  items,
  onEdit,
  onAll,
}: {
  items: Transaction[];
  onEdit: (item: Transaction) => void;
  onAll: () => void;
}) {
  return (
    <section className="panel overview-recent">
      <div className="panel-heading">
        <div>
          <h2>Recent activity</h2>
          <p>Your latest payments</p>
        </div>
        <button className="text-button" onClick={onAll}>
          View all <ChevronRight size={15} />
        </button>
      </div>
      {items.slice(0, 5).map((item) => (
        <button
          className="overview-recent-row"
          key={item.id}
          onClick={() => onEdit(item)}
        >
          <CategoryIcon
            category={item.category}
            className="overview-category-icon"
          />
          <span className="overview-recent-info">
            <strong>{merchantIdentity(item).name}</strong>
            <small>
              {item.category}{" "}
              <span className="overview-recent-method">· {item.method}</span>
            </small>
          </span>
          <span
            className={`overview-recent-amount ${item.kind === "income" || item.kind === "refund" ? "positive" : ""}`}
          >
            <strong>
              {item.kind === "expense"
                ? "−"
                : item.kind === "income" || item.kind === "refund"
                  ? "+"
                  : ""}
              {currencyMoney(item.amount, currencyOf(item))}
            </strong>
            <small>{displayDate(item.date)}</small>
          </span>
        </button>
      ))}
      {!items.length && (
        <div className="overview-empty overview-empty-state">
          <ReceiptText size={26} aria-hidden="true" />
          <strong>No activity yet</strong>
          <p>Payments you import or add for this month will appear here.</p>
        </div>
      )}
    </section>
  );
}
