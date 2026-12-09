import type { LucideIcon } from "lucide-react";

export default function SpendingSummaryStat({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string | number;
  hint: string;
  icon: LucideIcon;
  tone: "payments" | "refunds";
}) {
  return (
    <div className={`spending-summary-stat ${tone}`}>
      <span className="spending-stat-label">
        <span className="spending-stat-icon">
          <Icon size={17} aria-hidden="true" />
        </span>
        {label}
      </span>
      <strong>{value}</strong>
      <small>{hint}</small>
    </div>
  );
}
