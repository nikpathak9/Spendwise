"use client";
import type { WorkspaceTab } from "@/types/workspace";
import { navigationSection } from "@/lib/workspace-navigation";

export default function SectionNavigation({
  tab,
  onNavigate,
}: {
  tab: WorkspaceTab;
  onNavigate: (tab: WorkspaceTab) => void;
}) {
  const section = navigationSection(tab);
  const tabs: { label: string; tab: WorkspaceTab }[] =
    section === "Accounts"
      ? [
          { label: "Bank accounts", tab: "Bank accounts" },
          { label: "Credit cards", tab: "Credit cards" },
        ]
      : section === "Review"
        ? [
            { label: "Payments to review", tab: "Review inbox" },
            { label: "Duplicates", tab: "Duplicates" },
          ]
        : [];
  if (!tabs.length) return null;
  return (
    <nav className="section-navigation" aria-label={`${section} sections`}>
      {tabs.map((item) => (
        <button
          key={item.tab}
          aria-current={tab === item.tab ? "page" : undefined}
          onClick={() => onNavigate(item.tab)}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );
}
