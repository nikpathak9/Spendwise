"use client";
import { useState } from "react";
import { money } from "@/lib/domain";
import { displayDate } from "@/lib/dates";
import type { OverviewWeek } from "@/types/overview";

export default function WeeklySpendingChart({
  weeks,
}: {
  weeks: OverviewWeek[];
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const peak = Math.max(1, ...weeks.map((week) => week.amount));
  const active = selected === null ? null : weeks[selected];
  return (
    <div className="overview-weekly">
      <div className="overview-weekly-heading">
        <span>Spending by week</span>
        <strong>{active ? money(active.amount) : "INR"}</strong>
      </div>
      <div
        className="overview-weekly-bars"
        aria-label="Captured INR spending by calendar week"
      >
        {weeks.map((week, index) => (
          <button
            key={week.start}
            className="overview-week"
            aria-label={`${displayDate(week.start)} to ${displayDate(week.end)}: ${money(week.amount)} captured spending`}
            aria-pressed={selected === index}
            onClick={() => setSelected(index)}
            onFocus={() => setSelected(index)}
            onMouseEnter={() => setSelected(index)}
          >
            <span className="overview-week-track" aria-hidden="true">
              <span style={{ height: `${(week.amount / peak) * 100}%` }} />
            </span>
            <small aria-hidden="true">{week.label}</small>
          </button>
        ))}
      </div>
      <p>
        {weeks.every((week) => week.amount === 0)
          ? "No INR expenses captured this month"
          : active
            ? `${displayDate(active.start)} – ${displayDate(active.end)} · select a week`
            : "Captured payments · select a week"}
      </p>
    </div>
  );
}
