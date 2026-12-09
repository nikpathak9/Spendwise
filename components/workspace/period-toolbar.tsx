"use client";
import {
  Download,
  Upload,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
} from "lucide-react";
import { monthLabel } from "@/lib/dates";
import { today } from "@/lib/domain";
import type { ReactNode } from "react";
export default function PeriodToolbar({
  month,
  setMonth,
  shiftMonth,
  transactionCount,
  onImport,
  onExport,
  showActions = false,
  children,
  actionCountLabel,
  compactCurrentMonth = false,
}: {
  month: string;
  setMonth: (month: string) => void;
  shiftMonth: (offset: number) => void;
  transactionCount: number;
  onImport: () => void;
  onExport: () => void;
  showActions?: boolean;
  children?: ReactNode;
  actionCountLabel?: string;
  compactCurrentMonth?: boolean;
}) {
  const currentMonth = today().slice(0, 7);
  return (
    <div className="toolbar">
      <div className="month-control">
        <button
          className="icon-button"
          onClick={() => shiftMonth(-1)}
          aria-label="Previous month"
        >
          <ChevronLeft size={17} />
        </button>
        <label>
          <input
            aria-label="Selected month"
            type="month"
            value={month}
            onChange={(e) => {
              if (e.target.value) setMonth(e.target.value);
            }}
          />
          {monthLabel(month)}
          <ChevronDown size={14} />
        </label>
        <button
          className="icon-button"
          onClick={() => shiftMonth(1)}
          aria-label="Next month"
        >
          <ChevronRight size={17} />
        </button>
      </div>
      {children}
      <div className="toolbar-actions">
        {month !== currentMonth && (
          <button
            className="button secondary small-button"
            aria-label="This month"
            title="This month"
            onClick={() => setMonth(currentMonth)}
          >
            {compactCurrentMonth ? <CalendarDays size={16} /> : "This month"}
          </button>
        )}
        {showActions && (
          <details className="period-actions">
            <summary className="button secondary small-button">
              More actions <ChevronDown size={14} />
            </summary>
            <div className="period-actions-menu">
              <span className="muted">
                {actionCountLabel ||
                  `${transactionCount} transactions this month`}
              </span>
              <button
                className="button secondary small-button"
                onClick={() => onImport()}
              >
                <Upload size={15} />
                Import CSV
              </button>
              <button
                className="button secondary small-button"
                onClick={onExport}
              >
                <Download size={15} />
                Export
              </button>
            </div>
          </details>
        )}
      </div>
    </div>
  );
}
