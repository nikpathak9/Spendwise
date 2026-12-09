"use client";
import { ArrowUpRight, CreditCard, Landmark, Wallet } from "lucide-react";
import { money } from "@/lib/domain";

export default function FundingTile({
  kind,
  amount,
  total,
  onOpen,
}: {
  kind: "bank" | "credit" | "unassigned";
  amount: number;
  total: number;
  onOpen: () => void;
}) {
  const Icon =
    kind === "bank" ? Landmark : kind === "credit" ? CreditCard : Wallet;
  const label =
    kind === "bank"
      ? "Bank accounts"
      : kind === "credit"
        ? "Credit cards"
        : "Unassigned & cash";
  const share = total > 0 ? Math.round((amount / total) * 100) : 0;
  return (
    <button className={`overview-funding-tile ${kind}`} onClick={onOpen}>
      <span className="overview-funding-label">
        <span className="overview-funding-icon">
          <Icon size={16} />
        </span>
        {label}
        <ArrowUpRight size={15} />
      </span>
      <strong>{money(amount)}</strong>
      <span className="overview-funding-detail">
        {share}% of captured INR spending
      </span>
      <span className="overview-funding-track" aria-hidden="true">
        <span style={{ width: `${share}%` }} />
      </span>
    </button>
  );
}
