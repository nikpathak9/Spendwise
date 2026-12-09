import type { CSSProperties } from "react";
import { categoryAppearance } from "@/lib/category-appearance";

export default function CategoryIcon({
  category,
  className = "",
}: {
  category: string;
  className?: string;
}) {
  const appearance = categoryAppearance(category);
  const Icon = appearance.icon;
  return (
    <span
      className={`merchant-icon category-icon ${className}`}
      style={{ "--category-color": appearance.color } as CSSProperties}
      aria-hidden="true"
    >
      {Icon ? (
        <Icon size={20} strokeWidth={1.8} />
      ) : (
        <span>{appearance.initials}</span>
      )}
    </span>
  );
}
