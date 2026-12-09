import {
  LayoutDashboard,
  ArrowLeftRight,
  Inbox,
  PieChart as PieIcon,
  Settings2,
  Landmark,
  Target,
} from "lucide-react";
export const NAV = [
  { name: "Overview", tab: "Overview", icon: LayoutDashboard },
  { name: "Spending", tab: "Spending", icon: PieIcon },
  { name: "Accounts", tab: "Bank accounts", icon: Landmark },
  { name: "Transactions", tab: "Transactions", icon: ArrowLeftRight },
  { name: "Review", tab: "Review inbox", icon: Inbox },
  { name: "Budgets", tab: "Budgets", icon: Target },
  { name: "Settings", tab: "Connections", icon: Settings2 },
] as const;
