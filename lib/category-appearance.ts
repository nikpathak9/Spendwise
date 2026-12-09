import {
  ShoppingBasket,
  UtensilsCrossed,
  ShoppingBag,
  CarFront,
  Zap,
  Repeat2,
  HeartPulse,
  Plane,
  GraduationCap,
  Clapperboard,
  House,
  Gift,
  Ellipsis,
  CircleHelp,
  ShieldCheck,
  Gamepad2,
  UsersRound,
  HandHeart,
  Building2,
  ArrowLeftRight,
  Package,
} from "lucide-react";
import type { CategoryAppearance } from "../types/category-appearance";

const appearances: Record<string, CategoryAppearance> = {
  groceries: { icon: ShoppingBasket, color: "#047857" },
  "food & dining": { icon: UtensilsCrossed, color: "#c2410c" },
  shopping: { icon: ShoppingBag, color: "#be185d" },
  transport: { icon: CarFront, color: "#2563eb" },
  "bills & utilities": { icon: Zap, color: "#b45309" },
  subscriptions: { icon: Repeat2, color: "#7c3aed" },
  healthcare: { icon: HeartPulse, color: "#e11d48" },
  travel: { icon: Plane, color: "#0e7490" },
  education: { icon: GraduationCap, color: "#4338ca" },
  entertainment: { icon: Clapperboard, color: "#a21caf" },
  rent: { icon: House, color: "#0f766e" },
  "family & gifts": { icon: Gift, color: "#c02637" },
  other: { icon: Ellipsis, color: "#475569" },
  uncategorized: { icon: CircleHelp, color: "#64748b" },
  policy: { icon: ShieldCheck, color: "#0369a1" },
  games: { icon: Gamepad2, color: "#6d28d9" },
  friend: { icon: UsersRound, color: "#b83280" },
  family: { icon: HandHeart, color: "#c02637" },
  mygate: { icon: Building2, color: "#1d4ed8" },
  "self account": { icon: ArrowLeftRight, color: "#0f766e" },
  stuff: { icon: Package, color: "#9a3412" },
};
const aliases: Record<string, string> = {
  "food and dining": "food & dining",
  dining: "food & dining",
  insurance: "policy",
  policies: "policy",
  gaming: "games",
  friends: "friend",
  shop: "shopping",
  gifts: "family & gifts",
  "self-account": "self account",
  "self-account transfer": "self account",
  unknown: "uncategorized",
};
const customColors = [
  "#047857",
  "#c2410c",
  "#be185d",
  "#2563eb",
  "#7c3aed",
  "#0e7490",
  "#b45309",
  "#a21caf",
];

export function categoryAppearance(category: string): CategoryAppearance {
  const key = category.trim().replace(/\s+/g, " ").toLowerCase();
  const resolved = Object.hasOwn(aliases, key) ? aliases[key] : key;
  const preset = Object.hasOwn(appearances, resolved)
    ? appearances[resolved]
    : undefined;
  if (preset) return preset;
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  const words = key.match(/[\p{L}\p{N}]+/gu) || [];
  const first = words.at(0) || "?";
  const last = words.at(-1) || first;
  const initials =
    words.length > 1
      ? Array.from(first)[0] + Array.from(last)[0]
      : Array.from(first).slice(0, 2).join("");
  return {
    icon: null,
    color: customColors[hash % customColors.length],
    initials: initials.toUpperCase(),
  };
}
